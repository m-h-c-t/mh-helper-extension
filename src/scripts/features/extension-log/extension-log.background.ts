import type { LoggerService } from '@scripts/services/logging';

import { createExtensionMessenger } from '@scripts/services/messaging/bridge';

import type { ExtensionLogData } from './extension-log.protocol';

import { extensionLogBridge } from './extension-log.protocol';

export const extensionLogExtensionMessenger = createExtensionMessenger(extensionLogBridge);

export class ExtensionLogBackground {
    constructor(
        private readonly logger: LoggerService
    ) { }

    protected readonly messageNamespace = 'extensionLog';
    init() {
        extensionLogExtensionMessenger.onMessage('log', (message) => {
            this.handleLog(message.data);
        });
    }

    private handleLog(data: ExtensionLogData) {
        this.logger.log(data.level, data.message, ...(data.args ?? []));
    }
}
