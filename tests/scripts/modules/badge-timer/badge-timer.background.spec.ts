import type { LoggerService } from '@scripts/services/logging';
import type { SettingsService, UserSettings } from '@scripts/services/settings/settings.service';

import { BadgeTimerBackground } from '@scripts/modules/badge-timer/badge-timer.background';
import { mock } from 'vitest-mock-extended';

const messenger = vi.hoisted(() => ({
    onMessage: vi.fn(),
    sendMessage: vi.fn(),
}));

vi.mock('@webext-core/messaging', () => ({
    defineExtensionMessaging: () => messenger,
}));

describe('BadgeTimerBackground horn-ready alert', () => {
    const TAB_ID = 42;
    let tabsUpdate: ReturnType<typeof vi.fn>;
    let confirmSpy: ReturnType<typeof vi.fn>;

    async function showAlert(type: UserSettings['notification-alert-type']) {
        // Reach the private alert routing directly; the full horn-ready timer flow is not under test here
        const bg = new BadgeTimerBackground(mock<LoggerService>(), mock<SettingsService>()) as unknown as {
            settings: UserSettings;
            showHornReadyAlert(tabId: number): Promise<void>;
        };
        bg.settings = {'notification-alert-type': type} as UserSettings;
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

        expect(messenger.sendMessage).toHaveBeenCalledWith('confirmHorn', undefined, TAB_ID);
        expect(tabsUpdate).not.toHaveBeenCalled();
        expect(confirmSpy).not.toHaveBeenCalled();
    });

    it('intrusive: activates the tab then sends confirmHorn', async () => {
        await showAlert('intrusive');

        expect(tabsUpdate).toHaveBeenCalledWith(TAB_ID, {active: true});
        expect(messenger.sendMessage).toHaveBeenCalledWith('confirmHorn', undefined, TAB_ID);
        expect(tabsUpdate.mock.invocationCallOrder[0])
            .toBeLessThan(messenger.sendMessage.mock.invocationCallOrder[0]);
    });

    it('none: does nothing', async () => {
        await showAlert('none');

        expect(tabsUpdate).not.toHaveBeenCalled();
        expect(messenger.sendMessage).not.toHaveBeenCalled();
    });
});
