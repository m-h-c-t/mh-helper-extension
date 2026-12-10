// @vitest-environment happy-dom
import { HornHud } from '@scripts/util/hornHud';

const ACTIVE = 'huntersHornView__message--active';

function buildHud() {
    document.body.innerHTML = `
        <div class="huntersHornView">
            <div class="huntersHornView__messageContainer">
                <div class="huntersHornView__message"></div>
            </div>
        </div>`;
}

function getGameMessageDom() {
    return document.querySelector<HTMLElement>('.huntersHornView__message:not(.mhct-hornMessage)')!;
}

function getMhctMessageDom() {
    return document.querySelector<HTMLElement>('.mhct-hornMessage');
}

/**
 * Simulates the game's HuntersHornView.showMessage().
 * Timed messages (e.g. friend hunt) have a countdown button, persistent ones (e.g. bait disarmed) an action button.
 */
function showGameMessage({timed, onClick = () => { /* noop */ }}: {timed: boolean, onClick?: () => void}) {
    const dom = getGameMessageDom();
    const view = document.createElement('div');
    view.className = 'huntersHornMessageView';
    view.innerHTML = timed
        ? `<div class="huntersHornMessageView__title">Friend hunt</div><button class="huntersHornMessageView__countdown"></button>`
        : `<div class="huntersHornMessageView__title">You have disarmed your bait.</div><button class="huntersHornMessageView__action"></button>`;
    view.querySelector('button')!.addEventListener('click', onClick);
    dom.replaceChildren(view);
    dom.classList.add(ACTIVE);
    return view;
}

/** Simulates the game's countdown expiring: clearMessage(); update() -> showCountdown() */
function finishGameMessage() {
    getGameMessageDom().classList.remove(ACTIVE);
}

function mhctText() {
    return getMhctMessageDom()?.querySelector('.huntersHornMessageView__text')?.textContent ?? null;
}

describe('HornHud.showMessage', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        buildHud();
    });

    afterEach(async () => {
        await vi.runAllTimersAsync();
        vi.useRealTimers();
    });

    it('never modifies the game message element contents', async () => {
        const gameView = showGameMessage({timed: false});

        void HornHud.showMessage('Hunt submitted');
        await vi.advanceTimersByTimeAsync(10_000);

        expect(getGameMessageDom().firstElementChild).toBe(gameView);
    });

    it('does not resurrect a game message that finished while MHCT message was shown', async () => {
        showGameMessage({timed: true});

        void HornHud.showMessage('Hunt submitted');
        void HornHud.showMessage('Convertible submitted');
        await vi.advanceTimersByTimeAsync(1_000);
        expect(getMhctMessageDom()?.classList.contains(ACTIVE) ?? false).toBe(false);

        finishGameMessage();
        await vi.advanceTimersByTimeAsync(400);
        expect(mhctText()).toBe('Hunt submitted');
        await vi.advanceTimersByTimeAsync(10_000);

        expect(getGameMessageDom().classList.contains(ACTIVE)).toBe(false);
        expect(getMhctMessageDom()?.classList.contains(ACTIVE)).toBe(false);
    });

    it('covers a persistent game message while showing, then reveals it with handlers intact', async () => {
        const onClick = vi.fn();
        showGameMessage({timed: false, onClick});

        void HornHud.showMessage('Hunt submitted');
        await vi.advanceTimersByTimeAsync(500);
        expect(getMhctMessageDom()!.classList.contains(ACTIVE)).toBe(true);
        expect(getGameMessageDom().classList.contains('mhct-hornMessage--obscured')).toBe(true);

        await vi.advanceTimersByTimeAsync(10_000);
        expect(getGameMessageDom().classList.contains('mhct-hornMessage--obscured')).toBe(false);
        expect(getGameMessageDom().classList.contains(ACTIVE)).toBe(true);

        getGameMessageDom().querySelector('button')!.click();
        expect(onClick).toHaveBeenCalledOnce();
    });

    it('waits for a timed game message to fully finish before showing', async () => {
        showGameMessage({timed: true});

        void HornHud.showMessage('Hunt submitted');
        await vi.advanceTimersByTimeAsync(4_000);
        expect(mhctText()).toBeNull();
        expect(getGameMessageDom().classList.contains('mhct-hornMessage--obscured')).toBe(false);

        // Game's countdown runs out
        finishGameMessage();
        await vi.advanceTimersByTimeAsync(400);
        expect(mhctText()).toBe('Hunt submitted');
        expect(getMhctMessageDom()!.classList.contains(ACTIVE)).toBe(true);
    });

    it('yields to a timed game message that appears mid-display, then shows again', async () => {
        void HornHud.showMessage('Hunt submitted');
        await vi.advanceTimersByTimeAsync(500);
        expect(getMhctMessageDom()!.classList.contains(ACTIVE)).toBe(true);

        showGameMessage({timed: true});
        await vi.advanceTimersByTimeAsync(10);
        expect(getMhctMessageDom()!.classList.contains(ACTIVE)).toBe(false);
        expect(getGameMessageDom().classList.contains('mhct-hornMessage--obscured')).toBe(false);

        await vi.advanceTimersByTimeAsync(3_000);
        expect(getMhctMessageDom()!.classList.contains(ACTIVE)).toBe(false);

        finishGameMessage();
        await vi.advanceTimersByTimeAsync(400);
        expect(mhctText()).toBe('Hunt submitted');
        expect(getMhctMessageDom()!.classList.contains(ACTIVE)).toBe(true);
    });

    it('stops waiting on a timed game message that never clears', async () => {
        showGameMessage({timed: true});

        void HornHud.showMessage('Hunt submitted');
        await vi.advanceTimersByTimeAsync(9_000);
        expect(mhctText()).toBeNull();
        await vi.advanceTimersByTimeAsync(1_500);
        expect(mhctText()).toBe('Hunt submitted');
    });

    it('shows queued messages in order', async () => {
        void HornHud.showMessage('first');
        void HornHud.showMessage('second', 'error');

        await vi.advanceTimersByTimeAsync(100);
        expect(mhctText()).toBe('first');

        await vi.advanceTimersByTimeAsync(2_500);
        expect(mhctText()).toBe('second');
    });

    it('advances the queue immediately when the user dismisses a message', async () => {
        const firstDone = vi.fn();
        void HornHud.showMessage('first').then(firstDone);
        void HornHud.showMessage('second');

        await vi.advanceTimersByTimeAsync(100);
        getMhctMessageDom()!.querySelector<HTMLButtonElement>('.huntersHornMessageView__countdown')!.click();
        // Far less than the first message's 2s duration
        await vi.advanceTimersByTimeAsync(400);

        expect(firstDone).toHaveBeenCalled();

        expect(mhctText()).toBe('second');
        expect(getMhctMessageDom()!.classList.contains(ACTIVE)).toBe(true);
    });

    it('recreates its element if the game re-renders the HUD', async () => {
        const first = HornHud.showMessage('first');
        await vi.runAllTimersAsync();
        await first;
        buildHud();

        void HornHud.showMessage('second');
        await vi.advanceTimersByTimeAsync(100);
        expect(mhctText()).toBe('second');
    });
});
