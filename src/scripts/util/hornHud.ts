/**
 * Utility class to assist in interacting with/gathering info on the horn in the HUD
 * This class can only be uses from contexts that have access to DOM.
 */
type MessageType = 'success' | 'warning' | 'error';

type DisplayResult = 'done' | 'interrupted';

interface QueuedMessage {
    message: string;
    type: MessageType;
    resolve: () => void;
}

const MESSAGE_ACTIVE_CLASS = 'huntersHornView__message--active';
const MHCT_MESSAGE_CLASS = 'mhct-hornMessage';
const GAME_MESSAGE_OBSCURED_CLASS = 'mhct-hornMessage--obscured';
// Matches the game's .huntersHornView__message transition duration
const TRANSITION_MS = 300;
// Game timed messages last 3-5s. Safety net in case one is never cleared (e.g. HUD re-rendered).
const MAX_GAME_MESSAGE_WAIT_MS = 10_000;

export class HornHud {
    private static messageQueue: QueuedMessage[] = [];
    private static isProcessingQueue = false;

    /**
     * Queue a message to show in the horn area. Messages are shown one at a time, each until its
     * timer runs out or the user dismisses it.
     *
     * MHCT messages are rendered in their own element next to the game's message element. The game's
     * element is never modified beyond being temporarily obscured, so the game stays in full control of
     * its own messages (timers, click handlers, clearing).
     *
     * Game messages take priority:
     * - Timed (countdown) messages, e.g. a friend hunt, are always shown in full first. If one appears
     *   while an MHCT message is showing, the MHCT message steps aside and is shown again afterwards.
     * - Persistent messages, e.g. out of bait, are covered while the MHCT message shows, then revealed.
     *
     * @returns A promise that resolves once this message has been removed.
     */
    public static showMessage(message: string, type: MessageType = 'success'): Promise<void> {
        return new Promise<void>((resolve) => {
            this.messageQueue.push({message, type, resolve});

            if (!this.isProcessingQueue) {
                void this.processQueue();
            }
        });
    }

    private static async processQueue() {
        this.isProcessingQueue = true;

        try {
            while (this.messageQueue.length > 0) {
                await this.waitForTimedGameMessage();

                const queued = this.messageQueue.shift()!;
                let result: DisplayResult = 'done';
                try {
                    result = await this.displayMessage(queued.message, queued.type);
                } finally {
                    if (result === 'interrupted') {
                        // Show it again once the game's message is finished
                        this.messageQueue.unshift(queued);
                    } else {
                        queued.resolve();
                    }
                }
            }
        } finally {
            this.isProcessingQueue = false;
        }
    }

    /**
     * Resolves once the game is not showing a timed message (one with a running countdown).
     */
    private static async waitForTimedGameMessage() {
        const gameMessageDom = this.getMessageDOM();
        if (gameMessageDom === null || !this.hasTimedGameMessage()) {
            return;
        }

        await new Promise<void>((resolve) => {
            const finish = () => {
                observer.disconnect();
                clearTimeout(timeout);
                resolve();
            };
            const observer = new MutationObserver(() => {
                if (!this.hasTimedGameMessage()) {
                    finish();
                }
            });
            observer.observe(gameMessageDom, {attributes: true, attributeFilter: ['class'], childList: true, subtree: true});
            const timeout = setTimeout(finish, MAX_GAME_MESSAGE_WAIT_MS);
        });

        // Let the game's message animate out before ours takes the spot
        await new Promise(r => setTimeout(r, TRANSITION_MS));
    }

    /**
     * Whether the game's message is active and has a countdown that's still running
     */
    private static hasTimedGameMessage() {
        return this.isMessageActive() &&
            this.getMessageDOM()?.querySelector('.huntersHornMessageView__countdown:not(.huntersHornMessageView__countdown--complete)') != null;
    }

    private static async displayMessage(message: string, type: MessageType): Promise<DisplayResult> {
        const messageDom = this.getOrCreateMhctMessageDOM();
        if (messageDom === null) {
            return 'done';
        }

        const messageTitle = 'MHCT';
        const duration = 2000 + 2000 * (type !== 'success' ? 1 : 0);

        const messageView = document.createElement('div');
        messageView.classList.add(
            'huntersHornMessageView',
            `huntersHornMessageView--mhct_${type}`
        );

        const title = document.createElement('div');
        title.classList.add('huntersHornMessageView__title');
        title.textContent = messageTitle;
        messageView.appendChild(title);

        const content = document.createElement('div');
        content.classList.add('huntersHornMessageView__content');
        const text = document.createElement('div');
        text.classList.add('huntersHornMessageView__text');
        text.textContent = message;
        content.appendChild(text);
        messageView.appendChild(content);

        const countdown = document.createElement('button');
        countdown.classList.add('huntersHornMessageView__countdown');
        countdown.innerHTML = `
            <div class="huntersHornMessageView__countdownButtonImage"></div>
            <svg class="huntersHornMessageView__countdownSVG">
                <circle r="46%" cx="50%" cy="50%" class="huntersHornMessageView__countdownCircleTrack"></circle>
                <circle r="46%" cx="50%" cy="50%" class="huntersHornMessageView__countdownCircle" style="animation-duration: ${duration}ms;"></circle>
            </svg>
        `;

        messageView.appendChild(countdown);

        // Obscure (not modify) any persistent game message while ours is up; it's revealed again afterwards.
        const gameMessageDom = this.getMessageDOM();
        gameMessageDom?.classList.add(GAME_MESSAGE_OBSCURED_CLASS);

        // Wait for the timer to run out, the user to dismiss it, or the game to show a timed message
        const dismissed = new Promise<DisplayResult>((resolve) => {
            const finish = (result: DisplayResult) => {
                clearTimeout(timeout);
                observer?.disconnect();
                resolve(result);
            };
            const timeout = setTimeout(() => finish('done'), duration);
            countdown.addEventListener('click', (e) => {
                e.preventDefault();
                finish('done');
            }, {once: true});

            let observer: MutationObserver | undefined;
            if (gameMessageDom) {
                observer = new MutationObserver(() => {
                    if (this.hasTimedGameMessage()) {
                        finish('interrupted');
                    }
                });
                observer.observe(gameMessageDom, {attributes: true, attributeFilter: ['class'], childList: true, subtree: true});
            }
        });

        messageDom.replaceChildren(messageView);
        // Force a reflow so the 'active' transition animates in when the element was just created
        void messageDom.offsetWidth;
        messageDom.classList.add(MESSAGE_ACTIVE_CLASS);

        const result = await dismissed;

        countdown.classList.add('huntersHornMessageView__countdown--complete');
        messageDom.classList.remove(MESSAGE_ACTIVE_CLASS);
        // Reveal the game message right away if it needs the spot, otherwise only once no more of ours
        // are waiting, to avoid flicker between them
        if (result === 'interrupted' || this.messageQueue.length === 0) {
            gameMessageDom?.classList.remove(GAME_MESSAGE_OBSCURED_CLASS);
        }

        // Allow ours to animate out before the next one (or the game's) takes the spot
        await new Promise(r => setTimeout(r, TRANSITION_MS));
        if (!messageDom.classList.contains(MESSAGE_ACTIVE_CLASS)) {
            messageDom.replaceChildren();
        }

        return result;
    }

    /**
     * Get the MHCT message element, creating it alongside the game's message element if needed.
     * It's re-created whenever the game re-renders the HUD.
     */
    private static getOrCreateMhctMessageDOM() {
        const container = this.getHornContainer()?.querySelector<HTMLElement>('.huntersHornView__messageContainer');
        if (!container) {
            return null;
        }

        let messageDom = container.querySelector<HTMLElement>(`.${MHCT_MESSAGE_CLASS}`);
        if (!messageDom) {
            messageDom = document.createElement('div');
            // Reuse the game's class to get identical positioning and transitions
            messageDom.classList.add('huntersHornView__message', MHCT_MESSAGE_CLASS);
            container.appendChild(messageDom);
        }

        return messageDom;
    }

    /**
     * Get the horn timer text.
     * @returns 'Ready' if the horn is ready or the timer if not ready. Null if the user is logged out.
     */
    public static getTimerText(): string | null {
        // The ready text is held in a different node
        if (this.canSoundHorn()) {
            return 'Ready';
        }

        return this.getHornContainer()?.querySelector<HTMLElement>('.huntersHornView__countdown')?.textContent ?? null;
    }

    /**
     * Check if the horn can be sounded if it's ready and not currently animated
     */
    public static canSoundHorn() {
        return !this.isMessageActive() && this.isHornReady() && !this.isHornSounding();
    }

    /**
     * Check if there is a reward puzzle message active
     */
    public static isPuzzleActive() {
        return this.getMessageTitle() === 'You have a King\'s Reward!';
    }

    /**
     * Sound the horn by simulating a mouse events on the horn DOM
     */
    public static async soundHorn() {
        // if (!this.canSoundHorn()) {
        //     return;
        // }

        // Body event via 'h'
        // document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'h' }));

        // or simulate click?
        const hornDOM = this.getHornDOM();
        if (hornDOM === null) {
            return;
        }

        // It must be done this way now. The 'click' event is specificly set to do nothing on the horn.
        // app.js defines that the 'mousedown' starts animation followed by 'mouseup' to end animation
        // and to take an active turn
        hornDOM.dispatchEvent(new MouseEvent('mousedown', {bubbles: true}));
        await new Promise(r => setTimeout(r, 250));
        hornDOM.dispatchEvent(new MouseEvent('mouseup', {bubbles: true}));

        return;
    }

    private static getHornContainer() {
        return document.querySelector<HTMLElement>('.huntersHornView');
    }

    private static getHornDOM() {
        return this.getHornContainer()?.querySelector<HTMLElement>('.huntersHornView__horn') ?? null;
    }

    private static getMessageDOM() {
        // The game's own message element (excludes the one MHCT adds)
        return this.getHornContainer()?.querySelector<HTMLElement>(`.huntersHornView__message:not(.${MHCT_MESSAGE_CLASS})`) ?? null;
    }

    /**
     * Gets the current hunter's horn message title
     * @returns The title, or null if a message is not active
     */
    private static getMessageTitle() {
        // Should only return title if the message is actively displaying to user
        if (this.isMessageActive()) {
            return this.getMessageDOM()?.querySelector<HTMLElement>('.huntersHornMessageView__title')?.textContent ?? null;
        }

        return null;
    }

    private static getTimerDOM() {
        return this.getHornContainer()?.querySelector<HTMLElement>('.huntersHornView__timer') ?? null;
    }

    /**
     * Check if the horn is in the ready state
     */
    private static isHornReady() {
        return this.getTimerDOM()?.classList.contains('ready') ?? false;
    }

    /**
     * Check if the horn is in the progress of sounding (animating)
     */
    private static isHornSounding() {
        return this.getHornDOM()?.classList.contains('huntersHornView__horn--sounding') ?? false;
    }

    /**
     * Check if a message is showing in the horn area
     */
    private static isMessageActive() {
        const messageDOM = this.getMessageDOM();
        if (messageDOM === null) {
            return false;
        }

        return messageDOM.classList.contains(MESSAGE_ACTIVE_CLASS);
    }
}
