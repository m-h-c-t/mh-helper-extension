// mswjs correctly handles promise listeners internally
import type { ExtensionLog } from '@scripts/features/extension-log/extension-log.page';
import type { SubmissionService } from '@scripts/services/submission.service';

import { BatchInterceptor } from '@mswjs/interceptors';
import { FetchInterceptor } from '@mswjs/interceptors/fetch';
import { XMLHttpRequestInterceptor } from '@mswjs/interceptors/XMLHttpRequest';
import { LogLevel, type LoggerService } from '@scripts/services/logging';
import { hgResponseSchema, type HgResponse } from '@scripts/types/hg';
import qs from 'qs';
import { Emitter, TypedEvent, type EventMap } from 'rettime';
import z from 'zod';

export interface RequestEventParams {
    url: URL;
    requestId: string;
    request: RequestBody;
}

export interface ResponseEventParams extends RequestEventParams {
    response: HgResponse;
}

class InterceptorRequestEvent extends TypedEvent<void, void | Promise<void>, 'request'> implements RequestEventParams {
    readonly url: URL;
    readonly requestId: string;
    readonly request: RequestBody;

    constructor(params: RequestEventParams) {
        super('request');
        this.url = params.url;
        this.requestId = params.requestId;
        this.request = params.request;
    }
}

class InterceptorResponseEvent extends TypedEvent<void, void | Promise<void>, 'response'> implements ResponseEventParams {
    readonly url: URL;
    readonly requestId: string;
    readonly request: RequestBody;
    readonly response: HgResponse;

    constructor(params: ResponseEventParams) {
        super('response');
        this.url = params.url;
        this.requestId = params.requestId;
        this.request = params.request;
        this.response = params.response;
    }
}

// eslint-disable-next-line @typescript-eslint/consistent-type-definitions
export type InterceptorEventMap = {
    request: InterceptorRequestEvent;
    response: InterceptorResponseEvent;
};

export type InterceptorEventName = keyof InterceptorEventMap;

export type InterceptorListener<EventName extends InterceptorEventName> = EventMap.Listener<InterceptorEventMap, EventName>;

export interface RequestBody {
    [key: string]: undefined | string | RequestBody | (string | RequestBody)[];
}

/**
 * Service for intercepting HTTP requests and responses from MouseHunt game endpoints.
 *
 * This service uses the MSW (Mock Service Worker) interceptor to monitor XMLHttpRequest
 * and Fetch API calls, specifically targeting MouseHunt game AJAX endpoints. It validates
 * requests and responses, parses the data, and emits events for consumption by other
 * parts of the application.
 */
export class InterceptorService {
    private readonly interceptor = new BatchInterceptor({
        name: 'mhct-interceptor',
        interceptors: [
            new XMLHttpRequestInterceptor(),
            new FetchInterceptor(),
        ]
    });

    private emitter: Emitter<InterceptorEventMap>;

    constructor(private readonly logger: LoggerService, private readonly extensionLog: ExtensionLog, private readonly submissionService: SubmissionService) {
        this.emitter = new Emitter<InterceptorEventMap>();

        this.interceptor.on('request', async ({request, requestId}) => await this.processRequest(request, requestId));
        this.interceptor.on('response', ({response, request, requestId}) => void this.processResponse(response, request, requestId));

        this.interceptor.apply();
    }

    on<EventName extends InterceptorEventName>(
        eventName: EventName,
        listener: InterceptorListener<EventName>,
    ): this {
        this.emitter.on(eventName, listener);
        return this;
    }

    once<EventName extends InterceptorEventName>(
        eventName: EventName,
        listener: InterceptorListener<EventName>,
    ): this {
        this.emitter.once(eventName, listener);
        return this;
    }

    off<EventName extends InterceptorEventName>(
        eventName: EventName,
        listener: InterceptorListener<EventName>,
    ): this {
        this.emitter.removeListener(eventName, listener);
        return this;
    }

    private async processRequest(request: Request, requestId: string): Promise<void> {
        if (!this.isSupportedRequest(request)) {
            return;
        }

        const body = qs.parse(await request.clone().text());

        this.logger.debug(`Interceptor emitting request`, {
            id: requestId,
            url: new URL(request.url).pathname,
            request: body,
        });

        await this.emitter.emitAsPromise(new InterceptorRequestEvent({
            url: new URL(request.url),
            requestId: requestId,
            request: body,
        }));
    }

    private async processResponse(response: Response, request: Request, requestId: string) {
        if (!this.isSupportedRequest(request) || !this.isSupportedResponse(response)) {
            return;
        }

        const responseClone = response.clone();
        const json = await responseClone.json() as unknown;
        const responseParseResult = hgResponseSchema.safeParse(json);
        if (!responseParseResult.success) {
            // if there's no "user" key, don't even bother.
            if (typeof json !== 'object' || json === null || !('user' in json)) {
                return;
            }

            const prettyError = z.prettifyError(responseParseResult.error);
            this.logger.warn(`Interceptor encountered unexpected HG response\n\n ${prettyError}`, {
                url: response.url,
                error: responseParseResult.error,
            });

            await this.extensionLog.log(LogLevel.Warn, `Interceptor encountered unexpected HG response`, {
                url: response.url,
                error: responseParseResult.error,
                response: json,
            });

            let context: Record<string, unknown> = {};
            try {
                context = {};
                for (const issue of responseParseResult.error.issues) {
                    if (issue.path.length === 0) {
                        continue;
                    }

                    // Walk the json object along issue.path to extract the failing value
                    let current: unknown = json;
                    for (const segment of issue.path) {
                        if (current == null || typeof current !== 'object') {
                            current = undefined;
                            break;
                        }
                        current = (current as Record<PropertyKey, unknown>)[segment];
                    }

                    const pathKey = issue.path.join('.');
                    if (pathKey === 'user') {
                        // User data can contain sensitive information, so we skip it entirely
                        continue;
                    }

                    context[pathKey] = current;
                }
            } catch (e) {
                this.logger.error('Error while parsing Zod error context', e);
            }

            await this.submissionService.submitZodError(request.url, responseParseResult.error.issues, context);

            return;
        }

        const requestBody = qs.parse(await request.clone().text());

        this.logger.debug(`Interceptor emitting response`, {
            id: requestId,
            url: new URL(response.url).pathname,
            request: requestBody,
            response: responseParseResult.data,
        });

        await this.emitter.emitAsPromise(new InterceptorResponseEvent({
            url: new URL(response.url),
            requestId: requestId,
            request: requestBody,
            response: responseParseResult.data,
        }));
    }

    private isSupportedRequest(request: Request): boolean {
        if (!this.isSupportedUrl(request.url)) {
            return false;
        }

        const contentType = request.headers.get('content-type') ?? '';
        if (!contentType.includes('application/x-www-form-urlencoded')) {
            return false;
        }

        return true;
    }

    private isSupportedResponse(response: Response): boolean {
        if (!this.isSupportedUrl(response.url)) {
            return false;
        }

        const contentType = response.headers.get('content-type') ?? '';
        if (contentType.includes('application/json') || contentType.includes('text/javascript')) {
            return true;
        }

        return false;
    }

    private isSupportedUrl(url: string): boolean {
        const parsedUrl = new URL(url);

        return parsedUrl.origin === 'https://www.mousehuntgame.com'
            // TODO: Enable when hunter_hash is supported
            // && !parsedUrl.pathname.endsWith('/managers/ajax/users/session.php') // Ignore sensitive session calls
            && !parsedUrl.pathname.startsWith('/api/'); // Ignore mobile API calls
    }
}
