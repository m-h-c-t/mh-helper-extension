// @vitest-environment happy-dom
import { HORN_PROMPT_HOST_ID, HornPrompt } from '@scripts/features/badge-timer/horn-prompt';

function getShadowRoot() {
    return document.getElementById(HORN_PROMPT_HOST_ID)!.shadowRoot!;
}

function getDialog() {
    return getShadowRoot().querySelector('dialog')!;
}

function getButton(action: 'sound' | 'dismiss') {
    return getShadowRoot().querySelector<HTMLButtonElement>(`[data-action="${action}"]`)!;
}

describe('HornPrompt', () => {
    let onSound: ReturnType<typeof vi.fn<() => Promise<void>>>;
    let prompt: HornPrompt;

    beforeEach(() => {
        document.body.innerHTML = '';
        onSound = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
        prompt = new HornPrompt(onSound);
    });

    it('shows dialog with title and buttons', () => {
        prompt.show();

        expect(getDialog().open).toBe(true);
        expect(getDialog().textContent).toContain('Horn is ready!');
        expect(getButton('sound').textContent).toBe('Sound horn');
        expect(getButton('dismiss').textContent).toBe('Dismiss');
        expect(prompt.isOpen).toBe(true);
    });

    it('classic style shows browser-like text and keeps the same behaviour', () => {
        prompt.show({style: 'classic'});

        expect(getDialog().dataset.style).toBe('classic');
        expect(getDialog().textContent).toContain('MouseHunt Horn is Ready! Sound it now?');
        expect(getButton('sound').textContent).toBe('OK');
        expect(getButton('dismiss').textContent).toBe('Cancel');
        expect(getShadowRoot().activeElement).toBe(getButton('sound'));

        getButton('sound').click();
        expect(getDialog().open).toBe(false);
        expect(onSound).toHaveBeenCalledTimes(1);
    });

    it('switches back to the default style on the next show', () => {
        prompt.show({style: 'classic'});
        prompt.close();
        prompt.show();

        expect(getDialog().dataset.style).toBe('modern');
        expect(getButton('sound').textContent).toBe('Sound horn');
    });

    it('focuses Sound horn on show', () => {
        prompt.show();

        expect(getShadowRoot().activeElement).toBe(getButton('sound'));
    });

    it('Sound horn closes and sounds', () => {
        prompt.show();
        getButton('sound').click();

        expect(getDialog().open).toBe(false);
        expect(onSound).toHaveBeenCalledTimes(1);
    });

    it.each(['h', 'H'])('"%s" key closes and sounds', (key) => {
        prompt.show();
        getButton('dismiss').dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: true, composed: true}));

        expect(getDialog().open).toBe(false);
        expect(onSound).toHaveBeenCalledTimes(1);
    });

    it.each(['ctrlKey', 'altKey', 'metaKey'])('"h" with %s does not sound', (modifier) => {
        prompt.show();
        getButton('sound').dispatchEvent(new KeyboardEvent('keydown', {key: 'h', [modifier]: true, bubbles: true, composed: true}));

        expect(getDialog().open).toBe(true);
        expect(onSound).not.toHaveBeenCalled();
    });

    it('Dismiss closes without sounding', () => {
        prompt.show();
        getButton('dismiss').click();

        expect(getDialog().open).toBe(false);
        expect(onSound).not.toHaveBeenCalled();
    });

    it('Esc (cancel event) dismisses', () => {
        prompt.show();
        getDialog().dispatchEvent(new Event('cancel', {cancelable: true}));

        expect(getDialog().open).toBe(false);
        expect(onSound).not.toHaveBeenCalled();
    });

    it('click on backdrop dismisses', () => {
        prompt.show();
        getDialog().dispatchEvent(new MouseEvent('click', {bubbles: true}));

        expect(getDialog().open).toBe(false);
        expect(onSound).not.toHaveBeenCalled();
    });

    it('click on backdrop keeps the prompt open and Sound horn focused when dismiss-on-click is off', () => {
        prompt.show({dismissOnClickOutside: false});
        getButton('dismiss').focus();
        getDialog().dispatchEvent(new MouseEvent('click', {bubbles: true}));

        expect(getDialog().open).toBe(true);
        expect(getShadowRoot().activeElement).toBe(getButton('sound'));
        expect(onSound).not.toHaveBeenCalled();
    });

    it('dismiss-on-click turns back on for the next show', () => {
        prompt.show({dismissOnClickOutside: false});
        prompt.close();
        prompt.show();
        getDialog().dispatchEvent(new MouseEvent('click', {bubbles: true}));

        expect(getDialog().open).toBe(false);
    });

    it('click on content does not dismiss', () => {
        prompt.show();
        getShadowRoot().querySelector('.mhct-horn-prompt__content')!
            .dispatchEvent(new MouseEvent('click', {bubbles: true}));

        expect(getDialog().open).toBe(true);
    });

    it('show twice keeps one dialog', () => {
        prompt.show();
        prompt.show();

        expect(document.querySelectorAll(`#${HORN_PROMPT_HOST_ID}`)).toHaveLength(1);
        expect(getShadowRoot().querySelectorAll('dialog')).toHaveLength(1);
        expect(getDialog().open).toBe(true);
    });

    it('close() closes without sounding', () => {
        expect(() => prompt.close()).not.toThrow();

        prompt.show();
        prompt.close();

        expect(prompt.isOpen).toBe(false);
        expect(onSound).not.toHaveBeenCalled();
    });

    it('can show again after dismiss', () => {
        prompt.show();
        getButton('dismiss').click();
        prompt.show();

        expect(getDialog().open).toBe(true);
    });

    describe.each(['keydown', 'keyup', 'keypress'])('%s', (type) => {
        it.each([' ', 'Enter', 'Escape'])('"%s" inside the prompt does not reach document listeners', (key) => {
            const spy = vi.fn();
            document.addEventListener(type, spy);
            prompt.show();

            getButton('sound').dispatchEvent(new KeyboardEvent(type, {key, bubbles: true, composed: true}));

            expect(spy).not.toHaveBeenCalled();
            document.removeEventListener(type, spy);
        });
    });

    it('Escape keyup after Esc-dismiss does not reach the page', () => {
        const spy = vi.fn();
        document.addEventListener('keyup', spy);
        prompt.show();

        // Esc keydown closes the dialog; focus returns to the page, so the keyup lands outside the prompt
        getDialog().dispatchEvent(new Event('cancel', {cancelable: true}));
        document.body.dispatchEvent(new KeyboardEvent('keyup', {key: 'Escape', bubbles: true}));

        expect(spy).not.toHaveBeenCalled();

        // Only that one keyup is swallowed
        document.body.dispatchEvent(new KeyboardEvent('keyup', {key: 'Escape', bubbles: true}));
        expect(spy).toHaveBeenCalledTimes(1);
        document.removeEventListener('keyup', spy);
    });
});
