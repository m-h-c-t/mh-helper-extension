// @vitest-environment happy-dom
import type { InterceptorService } from '@scripts/services/interceptor.service';

import { BadgeTimer } from '@scripts/modules/badge-timer/badge-timer';
import { HornPrompt } from '@scripts/modules/badge-timer/horn-prompt';

vi.mock('@scripts/modules/badge-timer/horn-prompt');

const messenger = vi.hoisted(() => ({
    onMessage: vi.fn(),
    sendMessage: vi.fn(),
}));

vi.mock('@webext-core/messaging/page', () => ({
    defineWindowMessaging: () => messenger,
}));

type ResponseHandler = (event: {request: {action?: string}, response: {user?: unknown}}) => void;

describe('BadgeTimer', () => {
    let responseHandler: ResponseHandler;
    let prompt: HornPrompt;

    function getMessageHandler(name: string): () => unknown {
        const call = messenger.onMessage.mock.calls.find(([type]) => type === name);
        return call![1] as () => unknown;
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
            on: vi.fn((event: string, handler: ResponseHandler) => {
                if (event === 'response') {
                    responseHandler = handler;
                }
            }),
        } as unknown as InterceptorService;

        const badgeTimer = new BadgeTimer(interceptor);
        badgeTimer.init();
        prompt = vi.mocked(HornPrompt).mock.instances[0];
    });

    it('confirmHorn shows the prompt', () => {
        const confirmSpy = vi.fn(() => true);
        window.confirm = confirmSpy;

        void getMessageHandler('confirmHorn')();

        expect(prompt.show).toHaveBeenCalledTimes(1);
        expect(confirmSpy).not.toHaveBeenCalled();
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
