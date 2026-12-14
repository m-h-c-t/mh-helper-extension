import type { InterceptorService, RequestBody, RequestEventParams } from '@scripts/services/interceptor.service';
import type { HgResponse, User } from '@scripts/types/hg';

import { HornHud } from '@scripts/util/hornHud';
import { defineWindowMessaging } from '@webext-core/messaging/page';

import type { BadgeTimerProtocolMap, HornPromptOptions, TurnState } from './badge-timer.types';

import { HornPrompt } from './horn-prompt';

export const badgeTimerWindowMessenger = defineWindowMessaging<BadgeTimerProtocolMap>({
    namespace: 'mhct-helper-extension_badgeTimer',
});

const HORN_REQUEST_PATH = '/managers/ajax/turns/activeturn.php';

export class BadgeTimer {
    // The prompt can outlive readiness (e.g. horn sounded from another tab), so check again before sounding
    private readonly hornPrompt = new HornPrompt(async () => {
        if (HornHud.isHornReady()) {
            await this.soundHorn();
        }
    });

    constructor(
        private readonly interceptorService: InterceptorService
    ) {
        this.interceptorService.on('request', event => void this.handleRequest(event));
        this.interceptorService.on('response', ({request, response}) => void this.handleResponse(request, response));
    }

    /**
     * Returns the current user object or undefined if not logged in.
     * Unlogged-in users are represented as an empty array by the game.
     */
    private getCurrentUser(): User | undefined {
        return !Array.isArray(window.user) ? window.user : undefined;
    }

    init() {
        badgeTimerWindowMessenger.onMessage('playSound', (message) => {
            return this.playSound(message.data);
        });
        badgeTimerWindowMessenger.onMessage('soundHorn', () => {
            return this.soundHorn();
        });
        badgeTimerWindowMessenger.onMessage('confirmHorn', (message) => {
            return this.confirmHorn(message.data);
        });

        try {
            // On page load send initial state.
            // Unlogged-in user is represented as an empty array by the game, so we treat that as undefined.
            void badgeTimerWindowMessenger.sendMessage('sendTurnState', this.getTurnState(this.getCurrentUser()));
        } catch {
            // ignore errors
        }
    }

    /**
     * Tell the background as soon as the horn is being sounded, so an alert that comes due
     * before the response (and its new cooldown) arrives is not shown.
     */
    async handleRequest({url}: RequestEventParams) {
        if (url.pathname !== HORN_REQUEST_PATH) {
            return;
        }

        const turnState = this.getTurnState(this.getCurrentUser());
        if (turnState.success) {
            await badgeTimerWindowMessenger.sendMessage('sendTurnState', {...turnState, hornSounding: true});
        }
    }

    async handleResponse(request: RequestBody, response: HgResponse) {
        if (request.action === 'logout') {
            this.hornPrompt.close();
            await badgeTimerWindowMessenger.sendMessage('sendLoggedOut');
        } else {
            const turnState = this.getTurnState(response.user);
            // Horn no longer ready (sounded, King's Reward, logged out): the prompt is stale
            if (!turnState.success || turnState.nextActiveTurnSeconds > 0) {
                this.hornPrompt.close();
            }
            await badgeTimerWindowMessenger.sendMessage('sendTurnState', turnState);
        }
    }

    private getTurnState(user: User | undefined): TurnState {
        let turnState: TurnState;
        if (!user) {
            turnState = {
                success: false,
                error: 'Logged out'
            };
        } else {
            if (user.has_puzzle) {
                turnState = {
                    success: false,
                    error: 'King\'s Reward'
                };
            } else {
                turnState = {
                    success: true,
                    nextActiveTurnSeconds: user.next_activeturn_seconds,
                    updatedAt: Date.now(),
                };
            }
        }

        return turnState;
    }

    private async playSound(sound: {url: string, volume: number}) {
        try {
            const audio = new Audio(sound.url);
            audio.volume = sound.volume;
            await audio.play();
        } catch {
            // Ignore errors, auto play might be blocked
        }
    }

    private async soundHorn() {
        await HornHud.soundHorn();
    }

    private confirmHorn(options: HornPromptOptions) {
        this.hornPrompt.show(options);
    }
};
