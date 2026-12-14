import { defineBridge } from '@scripts/services/messaging/bridge';

export type TurnState = {
    success: true;
    nextActiveTurnSeconds: number;
    updatedAt: number; // Timestamp in milliseconds when this state was captured
    /** Set when the horn is being sounded and its response (with the new cooldown) is still pending. */
    hornSounding?: boolean;
} | {
    success: false;
    error: 'King\'s Reward' | 'Logged out' | 'Unknown';
};

/** Look of the in-page horn prompt: 'modern' is the MHCT-themed box; 'classic' mimics the browser's confirm() box. */
export type HornPromptStyle = 'modern' | 'classic';

export interface HornPromptOptions {
    style: HornPromptStyle;
    /** Whether clicking outside the prompt box dismisses it. */
    dismissOnClickOutside: boolean;
}

export interface BadgeTimerProtocolMap {
    getTimeLeft(): number;
    sendTurnState(turnState: TurnState): void;
    sendLoggedOut(): void;
    playSound(sound: {url: string, volume: number}): void;
    soundHorn(): void;
    confirmHorn(options: HornPromptOptions): void;
}

export const badgeTimerBridge = defineBridge<BadgeTimerProtocolMap>('mhct-helper-extension_badgeTimer', {
    getTimeLeft: 'none',
    sendTurnState: 'toBackground',
    sendLoggedOut: 'toBackground',
    playSound: 'toPage',
    soundHorn: 'toPage',
    confirmHorn: 'toPage',
});
