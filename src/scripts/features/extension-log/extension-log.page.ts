import type { LogLevel } from '@scripts/services/logging';

import { createWindowMessenger } from '@scripts/services/messaging/bridge';

import { extensionLogBridge } from './extension-log.protocol';

export const extensionLogWindowMessenger = createWindowMessenger(extensionLogBridge);

/**
 * Extension Log module to send log messages from the foreground to the background.
 *
 * Useful for having semi-persistent logs that can be viewed in the background page
 */
export class ExtensionLog {
    async log(level: LogLevel, message: unknown, ...args: unknown[]) {
        await extensionLogWindowMessenger.sendMessage('log', {level, message, args});
    }
}
