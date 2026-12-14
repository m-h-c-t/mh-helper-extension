import type { LogLevel } from '@scripts/services/logging';

import { defineBridge } from '@scripts/services/messaging/bridge';

export interface ExtensionLogData {
    level: LogLevel;
    message: unknown;
    args?: unknown[];
}

export interface ExtensionLogProtocolMap {
    log(data: ExtensionLogData): void;
}

export const extensionLogBridge = defineBridge<ExtensionLogProtocolMap>('mhct-helper-extension_extension-log', {
    log: 'toBackground',
});
