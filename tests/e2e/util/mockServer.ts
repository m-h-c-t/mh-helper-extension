import type { HgResponse } from '@scripts/types/hg';

import nock from 'nock';

/**
 * Utility class to simplify mocking and watching http calls to
 * the hg and mhct servers.
 */
export default class MockServer {
    private mhctServer: nock.Scope;
    private hgServer: nock.Scope;
    private pageInterceptor?: nock.Interceptor;
    private activeTurnInterceptor?: nock.Interceptor;

    public get MhctServer(): nock.Scope {
        return this.mhctServer;
    }

    public get HitGrabServer(): nock.Scope {
        return this.hgServer;
    }

    constructor() {
        this.hgServer = nock('https://www.mousehuntgame.com').defaultReplyHeaders({
            'Access-Control-Allow-Origin': '*',
            'Content-Type': 'application/json',
        });

        // Extension version must be 0 in main.js for it to call localhost (see setupDOM() in e2eSetup.ts)
        this.mhctServer = nock('https://www.mhct.win').defaultReplyHeaders({
            'Access-Control-Allow-Origin': '*',
            'Content-Type': 'application/json',
        });

        // Setup a few MHCT endpoints to reply happily! (200)
        this.mhctServer
            .persist()
            .post('/uuid.php')
            .reply(200, () => {
                return '1';
            }, {'content-type': 'text/html'});

        this.mhctServer
            .persist()
            .post('/intake.php')
            .reply(200, () => {
                return {
                    status: 'success',
                    message: 'Thanks for the hunt info!',
                };
            });

        this.mhctServer
            .persist()
            .post('/convertible_intake.php')
            .reply(200, () => {
                return {
                    status: 'success',
                    message: 'Thanks for the convertible info!',
                };
            });
    }

    /**
     * Wait for a specific request to be made to the mock server
     * @param event The type of event to listen for
     * @param url The full url to listen for
     * @param timeout How long to wait before rejecting the promise (default 5000ms)
     * @returns A promise that resolves when the request is made, or rejects on timeout
     */
    async on(event: 'request', url: string, timeout = 5000): Promise<{request: Request}> {
        const scopes = [this.hgServer, this.mhctServer];

        return new Promise((resolve, reject) => {
            const cleanup = () => {
                clearTimeout(timer);
                scopes.forEach(scope => scope.off(event, handler));
            };

            const handler = (request: Request) => {
                if (request.url === url) {
                    cleanup();
                    // nock may still read the original body
                    resolve({request: request.clone()});
                }
            };

            const timer = setTimeout(() => {
                cleanup();
                reject(new Error(`Timeout waiting for ${event} ${url}`));
            }, timeout);

            scopes.forEach(scope => scope.on(event, handler));
        });
    }

    /**
     * Utility method to set data returned from page.php
     * @param response The data to be returned from page.php
     */
    setPageResponse(response: HgResponse) {
        if (this.pageInterceptor != null) {
            nock.removeInterceptor(this.pageInterceptor);
        }

        this.pageInterceptor = this.hgServer.post(
            '/managers/ajax/pages/page.php'
        );
        this.pageInterceptor.reply(200, () => response);
    }

    /**
     * Utility method to set data returned from activeturn.php
     * @param response The data to be returned from activeturn.php
     */
    setActiveTurnResponse(response: HgResponse) {
        if (this.activeTurnInterceptor != null) {
            nock.removeInterceptor(this.activeTurnInterceptor);
        }

        this.activeTurnInterceptor = this.hgServer.post(
            '/managers/ajax/turns/activeturn.php'
        );
        this.activeTurnInterceptor.reply(200, () => {
            return response;
        });
    }
}
