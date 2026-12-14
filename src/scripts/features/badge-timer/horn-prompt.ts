import type { HornPromptOptions, HornPromptStyle } from './badge-timer.protocol';

export const HORN_PROMPT_HOST_ID = 'mhct-horn-prompt';

const TEXT: Record<HornPromptStyle, {title: string, sound: string, dismiss: string}> = {
    modern: {title: 'Horn is ready!', sound: 'Sound horn', dismiss: 'Dismiss'},
    classic: {title: 'MouseHunt Horn is Ready! Sound it now?', sound: 'OK', dismiss: 'Cancel'},
};

const STYLES = `
dialog {
    padding: 0;
    border: 2px solid #9B7617;
    border-radius: 8px;
    background: #fff8e5;
    color: #222;
    font-family: Verdana, Arial, sans-serif;
    box-shadow: 0 6px 24px rgba(0, 0, 0, 0.5);
}
dialog::backdrop {
    background: rgba(0, 0, 0, 0.55);
}
.mhct-horn-prompt__content {
    padding: 20px 24px;
    text-align: center;
}
.mhct-horn-prompt__title {
    margin: 0 0 16px;
    font-size: 18px;
    font-weight: bold;
}
.mhct-horn-prompt__buttons {
    display: flex;
    gap: 12px;
    justify-content: center;
}
button {
    padding: 8px 16px;
    border-radius: 4px;
    border: 1px solid #9B7617;
    font-size: 14px;
    cursor: pointer;
}
button[data-action="sound"] {
    background: #9B7617;
    color: #fff;
    font-weight: bold;
}
button[data-action="dismiss"] {
    background: #fff;
    color: #222;
}
button:focus-visible {
    outline: 3px solid #3b82f6;
    outline-offset: 2px;
}
.mhct-horn-prompt__origin {
    display: none;
}

/* Classic: look like the browser's own confirm() box */
dialog[data-style="classic"] {
    width: 360px;
    max-width: calc(100vw - 32px);
    border: 1px solid #3c3c3c;
    border-radius: 12px;
    background: #202124;
    color: #e8eaed;
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.6);
}
dialog[data-style="classic"]::backdrop {
    background: rgba(0, 0, 0, 0.4);
}
dialog[data-style="classic"] .mhct-horn-prompt__content {
    padding: 20px 24px 16px;
    text-align: left;
}
dialog[data-style="classic"] .mhct-horn-prompt__origin {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 16px;
    font-size: 15px;
    font-weight: 500;
}
dialog[data-style="classic"] .mhct-horn-prompt__origin svg {
    width: 16px;
    height: 16px;
    flex: none;
}
dialog[data-style="classic"] .mhct-horn-prompt__title {
    margin: 0 0 20px;
    font-size: 14px;
    font-weight: normal;
}
dialog[data-style="classic"] .mhct-horn-prompt__buttons {
    justify-content: flex-end;
    gap: 8px;
}
dialog[data-style="classic"] button {
    min-width: 64px;
    padding: 6px 16px;
    border-radius: 999px;
    font-family: inherit;
}
dialog[data-style="classic"] button[data-action="sound"] {
    border: 1px solid #c6a8ff;
    background: #c6a8ff;
    color: #202124;
    font-weight: 500;
}
dialog[data-style="classic"] button[data-action="dismiss"] {
    border: 1px solid #c6a8ff;
    background: transparent;
    color: #e8eaed;
}
`;

const GLOBE_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
    <circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"/>
</svg>`;

/**
 * Modal "Horn is ready!" prompt drawn over the MouseHunt page.
 * Space/Enter (the Sound horn button has focus) and 'h' sound the horn; Esc dismisses.
 * Clicking outside the box dismisses too, unless that is turned off; then the click keeps the Sound horn button
 * focused so Space/Enter still work afterwards.
 * Rendered inside a Shadow DOM so page styles and prompt styles don't affect each other.
 */
export class HornPrompt {
    private host: HTMLElement | null = null;
    private dialog: HTMLDialogElement | null = null;
    private soundButton: HTMLButtonElement | null = null;
    private dismissButton: HTMLButtonElement | null = null;
    private title: HTMLElement | null = null;
    private dismissOnClickOutside = true;

    constructor(private readonly onSound: () => Promise<void>) {}

    get isOpen(): boolean {
        return this.dialog?.open === true;
    }

    show({style = 'modern', dismissOnClickOutside = true}: Partial<HornPromptOptions> = {}): void {
        this.ensureDom();
        this.applyStyle(style);
        this.dismissOnClickOutside = dismissOnClickOutside;
        if (!this.host!.isConnected) {
            document.body.append(this.host!);
        }

        if (!this.dialog!.open) {
            this.dialog!.showModal();
        }
        this.soundButton!.focus();
    }

    close(): void {
        if (this.dialog?.open) {
            this.dialog.close();
        }
    }

    private applyStyle(style: HornPromptStyle): void {
        const text = TEXT[style];
        this.dialog!.dataset.style = style;
        this.title!.textContent = text.title;
        this.soundButton!.textContent = text.sound;
        this.dismissButton!.textContent = text.dismiss;
    }

    private sound(): void {
        this.close();
        void this.onSound();
    }

    private ensureDom(): void {
        if (this.host) {
            return;
        }

        const host = document.createElement('div');
        host.id = HORN_PROMPT_HOST_ID;
        const shadow = host.attachShadow({mode: 'open'});

        const style = document.createElement('style');
        style.textContent = STYLES;

        const dialog = document.createElement('dialog');
        dialog.setAttribute('aria-labelledby', 'mhct-horn-prompt-title');
        dialog.innerHTML = `
            <div class="mhct-horn-prompt__content">
                <p class="mhct-horn-prompt__origin">${GLOBE_ICON}<span>${location.hostname}</span></p>
                <p class="mhct-horn-prompt__title" id="mhct-horn-prompt-title">Horn is ready!</p>
                <div class="mhct-horn-prompt__buttons">
                    <button type="button" data-action="sound" autofocus>Sound horn</button>
                    <button type="button" data-action="dismiss">Dismiss</button>
                </div>
            </div>`;

        const soundButton = dialog.querySelector<HTMLButtonElement>('[data-action="sound"]')!;
        const dismissButton = dialog.querySelector<HTMLButtonElement>('[data-action="dismiss"]')!;

        soundButton.addEventListener('click', () => this.sound());
        dismissButton.addEventListener('click', () => this.close());

        // 'h' is the game's own horn hotkey: let it sound the horn from the prompt too
        dialog.addEventListener('keydown', (event) => {
            if (event.key.toLowerCase() === 'h' && !event.ctrlKey && !event.altKey && !event.metaKey) {
                event.preventDefault();
                this.sound();
            }
        });

        // Esc: we own closing so behaviour is the same across browsers
        dialog.addEventListener('cancel', (event) => {
            event.preventDefault();
            this.close();
            this.swallowNextEscapeKeyup();
        });

        // A click whose target is the dialog itself landed on the backdrop: the content wrapper fills the box
        dialog.addEventListener('click', (event) => {
            if (event.target === dialog && this.dismissOnClickOutside) {
                this.close();
                return;
            }

            // Clicks that don't hit a button would otherwise take focus away from Sound horn,
            // leaving Space/Enter with nothing to press
            if (!(event.target instanceof HTMLButtonElement)) {
                soundButton.focus();
            }
        });

        // Keep prompt keys away from the game's (and our own) keyboard shortcuts
        for (const type of ['keydown', 'keyup', 'keypress']) {
            host.addEventListener(type, event => event.stopPropagation());
        }

        shadow.append(style, dialog);

        this.host = host;
        this.dialog = dialog;
        this.soundButton = soundButton;
        this.dismissButton = dismissButton;
        this.title = dialog.querySelector<HTMLElement>('#mhct-horn-prompt-title');
    }

    /**
     * Esc closes the dialog on keydown, so focus is back on the page by the time its keyup fires.
     * Swallow that keyup before page handlers (e.g. "Esc closes popups") act on it.
     */
    private swallowNextEscapeKeyup(): void {
        const handler = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') {
                return;
            }
            event.stopImmediatePropagation();
            window.removeEventListener('keyup', handler, true);
        };
        window.addEventListener('keyup', handler, true);
    }
}
