import type { LoggerService } from '@scripts/services/logging';
import type { SettingsService, UserSettings } from '@scripts/services/settings/settings.service';

import { BadgeTimerBackground } from '@scripts/features/badge-timer/badge-timer.background';
import { Subject } from 'rxjs';
import { mock } from 'vitest-mock-extended';

const handlers = vi.hoisted(() => new Map<string, (message: unknown) => unknown>());
const messenger = vi.hoisted(() => ({
    onMessage: vi.fn((type: string, handler: (message: unknown) => unknown) => {
        handlers.set(type, handler);
    }),
    sendMessage: vi.fn(),
}));

vi.mock('@webext-core/messaging', () => ({
    defineExtensionMessaging: () => messenger,
}));

const TAB_ID = 42;
const NOW = 1_000_000;
const WINDOW_ID = 7;

describe('BadgeTimerBackground horn-ready alert', () => {
    let tabsUpdate: ReturnType<typeof vi.fn>;
    let confirmSpy: ReturnType<typeof vi.fn>;

    async function showAlert(
        type: UserSettings['notification-alert-type'],
        style: UserSettings['notification-alert-style'] = 'modern',
        stayOpen = false
    ) {
        // Reach the private alert routing directly; the full horn-ready timer flow is not under test here
        const bg = new BadgeTimerBackground(mock<LoggerService>(), mock<SettingsService>()) as unknown as {
            settings: UserSettings;
            showHornReadyAlert(tabId: number): Promise<void>;
        };
        bg.settings = {
            'notification-alert-type': type,
            'notification-alert-style': style,
            'notification-alert-stay-open': stayOpen,
        } as UserSettings;
        await bg.showHornReadyAlert(TAB_ID);
    }

    beforeEach(() => {
        messenger.sendMessage.mockReset().mockResolvedValue(undefined);
        tabsUpdate = vi.fn().mockResolvedValue({});
        confirmSpy = vi.fn(() => true);
        vi.stubGlobal('chrome', {tabs: {update: tabsUpdate}});
        vi.stubGlobal('confirm', confirmSpy);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('background: sends confirmHorn without activating the tab', async () => {
        await showAlert('background');

        expect(messenger.sendMessage).toHaveBeenCalledWith('confirmHorn', {style: 'modern', dismissOnClickOutside: true}, TAB_ID);
        expect(tabsUpdate).not.toHaveBeenCalled();
        expect(confirmSpy).not.toHaveBeenCalled();
    });

    it('intrusive: activates the tab then sends confirmHorn', async () => {
        await showAlert('intrusive');

        expect(tabsUpdate).toHaveBeenCalledWith(TAB_ID, {active: true});
        expect(messenger.sendMessage).toHaveBeenCalledWith('confirmHorn', {style: 'modern', dismissOnClickOutside: true}, TAB_ID);
        expect(tabsUpdate.mock.invocationCallOrder[0])
            .toBeLessThan(messenger.sendMessage.mock.invocationCallOrder[0]);
    });

    it.each(['background', 'intrusive'] as const)('%s: passes the prompt options through', async (type) => {
        await showAlert(type, 'classic', true);

        expect(messenger.sendMessage).toHaveBeenCalledWith('confirmHorn', {style: 'classic', dismissOnClickOutside: false}, TAB_ID);
    });

    it('none: does nothing', async () => {
        await showAlert('none');

        expect(tabsUpdate).not.toHaveBeenCalled();
        expect(messenger.sendMessage).not.toHaveBeenCalled();
    });
});

describe('BadgeTimerBackground taskbar flash', () => {
    let windowsUpdate: ReturnType<typeof vi.fn>;

    async function notify(settings: Partial<UserSettings>) {
        // Reach the private notification fan-out directly; the full horn-ready timer flow is not under test here
        const bg = new BadgeTimerBackground(mock<LoggerService>(), mock<SettingsService>()) as unknown as {
            settings: UserSettings;
            triggerHornReadyNotifications(tabId: number): Promise<void>;
        };
        bg.settings = {
            'notification-sound': false,
            'notification-desktop': false,
            'notification-alert-type': 'none',
            ...settings,
        } as UserSettings;
        await bg.triggerHornReadyNotifications(TAB_ID);
    }

    beforeEach(() => {
        messenger.sendMessage.mockReset().mockResolvedValue(undefined);
        windowsUpdate = vi.fn().mockResolvedValue({});
        vi.stubGlobal('chrome', {
            tabs: {update: vi.fn(), get: vi.fn().mockResolvedValue({id: TAB_ID, windowId: WINDOW_ID})},
            windows: {update: windowsUpdate},
        });
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('flashes the tab\'s window when enabled, even with no other notification on', async () => {
        await notify({'notification-flash-taskbar': true});

        expect(windowsUpdate).toHaveBeenCalledWith(WINDOW_ID, {drawAttention: true});
    });

    it('does not flash when disabled', async () => {
        await notify({'notification-flash-taskbar': false, 'notification-alert-type': 'background'});

        expect(windowsUpdate).not.toHaveBeenCalled();
        expect(messenger.sendMessage).toHaveBeenCalledWith('confirmHorn', expect.anything(), TAB_ID);
    });

    it('does not throw if flashing fails', async () => {
        windowsUpdate.mockRejectedValue(new Error('no window'));

        await expect(notify({'notification-flash-taskbar': true})).resolves.toBeUndefined();
    });
});

describe('BadgeTimerBackground horn alert delay', () => {
    let settings: Partial<UserSettings>;

    beforeEach(() => {
        vi.useFakeTimers({now: NOW});
        handlers.clear();
        messenger.sendMessage.mockReset();

        settings = {
            'enhancement-icon-timer': true,
            'notification-sound': true,
            'notification-volume': 100,
            'notification-custom': false,
            'notification-desktop': false,
            'notification-alert-type': 'background',
            'notification-alert-delay': 2,
        };

        vi.stubGlobal('chrome', {
            action: {
                setBadgeText: vi.fn(),
                setBadgeBackgroundColor: vi.fn(),
            },
            runtime: {
                getURL: (path: string) => `chrome-extension://id/${path}`,
            },
            tabs: {
                query: vi.fn().mockResolvedValue([{id: TAB_ID}]),
                update: vi.fn(),
            },
            notifications: {
                create: vi.fn(),
            },
        });
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    async function createBackground(hornReadyInSeconds: number) {
        const logger = {warn: vi.fn(), debug: vi.fn()} as unknown as LoggerService;
        const settingsService = {
            getAll: () => Promise.resolve(settings as UserSettings),
            updates$: new Subject(),
        } as unknown as SettingsService;

        const background = new BadgeTimerBackground(logger, settingsService);
        await background.init();

        handlers.get('sendTurnState')!({
            data: {success: true, nextActiveTurnSeconds: hornReadyInSeconds, updatedAt: NOW},
            sender: {tab: {id: TAB_ID}},
        });

        return background;
    }

    const soundCalls = () => messenger.sendMessage.mock.calls.filter(([type]) => type === 'playSound');

    it.each([
        {delay: 2, alertAt: 12},
        {delay: 0, alertAt: 10},
        {delay: -3, alertAt: 7},
        {delay: 15, alertAt: 25},
    ])('alerts $delay seconds relative to horn ready', async ({delay, alertAt}) => {
        settings['notification-alert-delay'] = delay;
        await createBackground(10);

        await vi.advanceTimersByTimeAsync((alertAt * 1000) - 500);
        expect(soundCalls()).toHaveLength(0);

        await vi.advanceTimersByTimeAsync(1000);
        expect(soundCalls()).toHaveLength(1);

        // Only alerts once
        await vi.advanceTimersByTimeAsync(5000);
        expect(soundCalls()).toHaveLength(1);
    });

    it('does not alert if horn is sounded during the delay', async () => {
        settings['notification-alert-delay'] = 5;
        await createBackground(10);

        await vi.advanceTimersByTimeAsync(12_000);
        expect(chrome.action.setBadgeText).toHaveBeenLastCalledWith({text: '🎺'});

        // User sounds the horn; a new turn state arrives
        handlers.get('sendTurnState')!({
            data: {success: true, nextActiveTurnSeconds: 900, updatedAt: Date.now()},
            sender: {tab: {id: TAB_ID}},
        });

        await vi.advanceTimersByTimeAsync(10_000);
        expect(soundCalls()).toHaveLength(0);
    });

    it('repeated ready-state messages neither postpone nor repeat the alert', async () => {
        settings['notification-alert-delay'] = 5;
        await createBackground(10);
        const sendReadyState = () => handlers.get('sendTurnState')!({
            data: {success: true, nextActiveTurnSeconds: 0, updatedAt: Date.now()},
            sender: {tab: {id: TAB_ID}},
        });

        // Horn ready at 10s; ready-state responses arrive during the alert delay
        await vi.advanceTimersByTimeAsync(11_000);
        sendReadyState();
        await vi.advanceTimersByTimeAsync(2000);
        sendReadyState();
        expect(soundCalls()).toHaveLength(0);

        // Alert still fires at 15s (10s + 5s delay)
        await vi.advanceTimersByTimeAsync(2500);
        expect(soundCalls()).toHaveLength(1);

        // More ready-state responses for the same unsounded horn do not alert again
        sendReadyState();
        await vi.advanceTimersByTimeAsync(10_000);
        sendReadyState();
        await vi.advanceTimersByTimeAsync(10_000);
        expect(soundCalls()).toHaveLength(1);

        // A new cooldown rearms the alert
        handlers.get('sendTurnState')!({
            data: {success: true, nextActiveTurnSeconds: 10, updatedAt: Date.now()},
            sender: {tab: {id: TAB_ID}},
        });
        await vi.advanceTimersByTimeAsync(15_500);
        expect(soundCalls()).toHaveLength(2);
    });

    it('ignores the delay when the webpage alert is off', async () => {
        settings['notification-alert-type'] = 'none';
        settings['notification-alert-delay'] = 5;
        await createBackground(10);

        await vi.advanceTimersByTimeAsync(9500);
        expect(soundCalls()).toHaveLength(0);

        await vi.advanceTimersByTimeAsync(1000);
        expect(soundCalls()).toHaveLength(1);
    });

    it('does not alert when the horn is being sounded as the delay runs out', async () => {
        settings['notification-alert-delay'] = 5;
        await createBackground(10);

        // User sounds the horn during the delay; the request is still in flight when the alert comes due
        await vi.advanceTimersByTimeAsync(14_000);
        handlers.get('sendTurnState')!({
            data: {success: true, nextActiveTurnSeconds: 0, updatedAt: Date.now(), hornSounding: true},
            sender: {tab: {id: TAB_ID}},
        });
        await vi.advanceTimersByTimeAsync(3000);
        expect(soundCalls()).toHaveLength(0);

        // The horn response brings the new cooldown, which rearms the alert
        handlers.get('sendTurnState')!({
            data: {success: true, nextActiveTurnSeconds: 10, updatedAt: Date.now()},
            sender: {tab: {id: TAB_ID}},
        });
        await vi.advanceTimersByTimeAsync(15_500);
        expect(soundCalls()).toHaveLength(1);
    });

    it('does not alert again while the horn it alerted for is being sounded', async () => {
        settings['notification-alert-delay'] = 0;
        // The page's user object is from when the cooldown started: it still says 10s until the horn
        await createBackground(10);
        const sendTurnState = (data: object) => handlers.get('sendTurnState')!({
            data: {success: true, updatedAt: Date.now(), ...data},
            sender: {tab: {id: TAB_ID}},
        });

        await vi.advanceTimersByTimeAsync(10_500);
        expect(soundCalls()).toHaveLength(1);

        // The user answers the prompt. The horn request is reported with the page's stale seconds...
        await vi.advanceTimersByTimeAsync(2000);
        sendTurnState({nextActiveTurnSeconds: 10, hornSounding: true});
        // ...then the extension's pre-hunt page request answers before the horn: still ready
        await vi.advanceTimersByTimeAsync(200);
        sendTurnState({nextActiveTurnSeconds: 0});
        await vi.advanceTimersByTimeAsync(1000);
        expect(soundCalls()).toHaveLength(1);

        // The horn response brings the new cooldown, which rearms the alert
        sendTurnState({nextActiveTurnSeconds: 10});
        await vi.advanceTimersByTimeAsync(10_500);
        expect(soundCalls()).toHaveLength(2);
    });

    it('accepts a delay stored as a string', async () => {
        settings['notification-alert-delay'] = '4' as unknown as number;
        await createBackground(10);

        await vi.advanceTimersByTimeAsync(13_500);
        expect(soundCalls()).toHaveLength(0);

        await vi.advanceTimersByTimeAsync(1000);
        expect(soundCalls()).toHaveLength(1);
    });

    it('clamps out-of-range delays', async () => {
        settings['notification-alert-delay'] = 100;
        await createBackground(10);

        await vi.advanceTimersByTimeAsync(25_500);
        expect(soundCalls()).toHaveLength(1);
    });
});
