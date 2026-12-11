export type TurnState = {
    success: true;
    nextActiveTurnSeconds: number;
    updatedAt: number; // Timestamp in milliseconds when this state was captured
} | {
    success: false;
    error: 'King\'s Reward' | 'Logged out' | 'Unknown';
};

/** Look of the in-page horn prompt: 'modern' is the MHCT-themed box; 'classic' mimics the browser's confirm() box. */
export type HornPromptStyle = 'modern' | 'classic';

export interface BadgeTimerProtocolMap {
    getTimeLeft(): number;
    sendTurnState(turnState: TurnState): void;
    sendLoggedOut(): void;
    playSound(sound: {url: string, volume: number}): void;
    soundHorn(): void;
    confirmHorn(style: HornPromptStyle): void;
}
