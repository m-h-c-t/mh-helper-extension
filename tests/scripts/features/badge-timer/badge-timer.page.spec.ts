// @vitest-environment happy-dom
import type { InterceptorService } from '@scripts/page/interceptor.service';

import { BadgeTimer } from '@scripts/features/badge-timer/badge-timer.page';
import { HornPrompt } from '@scripts/features/badge-timer/horn-prompt';
import { HornHud } from '@scripts/page/hornHud';

vi.mock('@scripts/features/badge-timer/horn-prompt');
vi.mock('@scripts/page/hornHud');

const messenger = vi.hoisted(() => ({
    onMessage: vi.fn(),
    sendMessage: vi.fn(),
}));

vi.mock('@webext-core/messaging/page', () => ({
    defineWindowMessaging: () => messenger,
}));

type ResponseHandler = (event: {request: {action?: string}, response: {user?: unknown}}) => void;
type RequestHandler = (event: {url: URL, requestId: string, request: object}) => Promise<void>;

describe('BadgeTimer', () => {
    let responseHandler: ResponseHandler;
    let requestHandler: RequestHandler;
    let prompt: HornPrompt;

    function getMessageHandler(name: string): (message?: {data: unknown}) => unknown {
        const call = messenger.onMessage.mock.calls.find(([type]) => type === name);
        return call![1] as (message?: {data: unknown}) => unknown;
    }

    async function respond(request: {action?: string}, user?: object) {
        responseHandler({request, response: {user}});
        await Promise.resolve();
    }

    beforeEach(() => {
        vi.mocked(HornPrompt).mockClear();
        messenger.onMessage.mockReset();
        messenger.sendMessage.mockReset().mockResolvedValue(undefined);

        const interceptor = {
            on: vi.fn((event: string, handler: unknown) => {
                if (event === 'response') {
                    responseHandler = handler as ResponseHandler;
                } else if (event === 'request') {
                    requestHandler = handler as RequestHandler;
                }
            }),
        } as unknown as InterceptorService;

        const badgeTimer = new BadgeTimer(interceptor);
        badgeTimer.init();
        prompt = vi.mocked(HornPrompt).mock.instances[0];
    });

    it.each(['modern', 'classic'] as const)('confirmHorn shows the in-page prompt in %s style', (style) => {
        const confirmSpy = vi.fn(() => true);
        window.confirm = confirmSpy;

        const options = {style, dismissOnClickOutside: false};
        void getMessageHandler('confirmHorn')({data: options});

        expect(prompt.show).toHaveBeenCalledWith(options);
        expect(confirmSpy).not.toHaveBeenCalled();
    });

    describe('horn request', () => {
        const request = (path: string) => requestHandler({
            url: new URL(`https://www.mousehuntgame.com${path}`),
            requestId: '1',
            request: {},
        });

        beforeEach(() => {
            messenger.sendMessage.mockClear();
        });

        afterEach(() => {
            vi.unstubAllGlobals();
        });

        it('sends a horn-sounding turn state', async () => {
            vi.stubGlobal('user', {next_activeturn_seconds: 0, has_puzzle: false});

            await request('/managers/ajax/turns/activeturn.php');

            expect(messenger.sendMessage).toHaveBeenCalledWith('sendTurnState', expect.objectContaining({
                success: true,
                nextActiveTurnSeconds: 0,
                hornSounding: true,
            }));
        });

        it('ignores other requests', async () => {
            vi.stubGlobal('user', {next_activeturn_seconds: 0, has_puzzle: false});

            await request('/managers/ajax/pages/page.php');

            expect(messenger.sendMessage).not.toHaveBeenCalled();
        });

        it('sends nothing when the turn state is an error', async () => {
            vi.stubGlobal('user', {next_activeturn_seconds: 0, has_puzzle: true});

            await request('/managers/ajax/turns/activeturn.php');

            expect(messenger.sendMessage).not.toHaveBeenCalled();
        });
    });

    it.each([
        {ready: true, sounds: 1},
        {ready: false, sounds: 0},
    ])('prompt Sound horn with horn ready=$ready sounds $sounds time(s)', async ({ready, sounds}) => {
        vi.mocked(HornHud.isHornReady).mockReturnValue(ready);
        vi.mocked(HornHud.soundHorn).mockClear().mockResolvedValue(undefined);
        const onSound = vi.mocked(HornPrompt).mock.calls[0][0];

        await onSound();

        expect(HornHud.soundHorn).toHaveBeenCalledTimes(sounds);
    });

    it('closes prompt when horn is no longer ready', async () => {
        await respond({action: 'activeturn'}, {next_activeturn_seconds: 900, has_puzzle: false});

        expect(prompt.close).toHaveBeenCalled();
    });

    it('closes prompt on King\'s Reward', async () => {
        await respond({action: 'activeturn'}, {next_activeturn_seconds: 0, has_puzzle: true});

        expect(prompt.close).toHaveBeenCalled();
    });

    it('closes prompt on logout', async () => {
        await respond({action: 'logout'});

        expect(prompt.close).toHaveBeenCalled();
    });

    it('keeps prompt open when horn is still ready', async () => {
        await respond({action: 'activeturn'}, {next_activeturn_seconds: 0, has_puzzle: false});

        expect(prompt.close).not.toHaveBeenCalled();
    });
});
