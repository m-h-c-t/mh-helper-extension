import type { ExtensionMessenger } from '@webext-core/messaging';
import type { WindowMessenger } from '@webext-core/messaging/page';

import { defineExtensionMessaging } from '@webext-core/messaging';
import { defineWindowMessaging } from '@webext-core/messaging/page';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type ProtocolMap = Record<string, any>;

/**
 * Where a message crosses the page (main world) / background boundary:
 * - `toBackground`: sent by the page, relayed by the content script to the background.
 * - `toPage`: sent by the background to a tab, relayed by the content script to the page.
 * - `none`: never relayed (e.g. popup <-> background only).
 */
export type BridgeRoute = 'toBackground' | 'toPage' | 'none';

export interface BridgeDefinition<TMap extends ProtocolMap> {
    readonly namespace: string;
    readonly routes: Readonly<Record<keyof TMap & string, BridgeRoute>>;
}

/**
 * Declares how every message of a protocol map is routed. `routes` must list every key of
 * the map, so adding a message fails to compile until it is routed.
 */
export function defineBridge<TMap extends ProtocolMap>(
    namespace: string,
    routes: Record<keyof TMap & string, BridgeRoute>
): BridgeDefinition<TMap> {
    return {namespace, routes};
}

/** Page-side (main world) messenger for a bridge. */
export function createWindowMessenger<TMap extends ProtocolMap>(def: BridgeDefinition<TMap>): WindowMessenger<TMap> {
    return defineWindowMessaging<TMap>({namespace: def.namespace});
}

/** Extension-side (background / content script) messenger for a bridge. */
export function createExtensionMessenger<TMap extends ProtocolMap>(_def: BridgeDefinition<TMap>): ExtensionMessenger<TMap> {
    return defineExtensionMessaging<TMap>();
}

type AnyHandler = (message: {data: unknown}) => Promise<unknown>;
interface UntypedMessenger {
    onMessage(type: string, handler: AnyHandler): unknown;
    sendMessage(type: string, data: unknown): Promise<unknown>;
}

/**
 * Content-script relay: forwards each routed message between the page and the background.
 * Throws if two bridges share a message type, since extension messaging has no namespace.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function registerBridges(defs: readonly BridgeDefinition<any>[]): void {
    const owners = new Map<string, string>();
    for (const def of defs) {
        for (const type of Object.keys(def.routes)) {
            const existing = owners.get(type);
            if (existing !== undefined) {
                throw new Error(`Duplicate bridged message type "${type}" in namespaces "${existing}" and "${def.namespace}"`);
            }
            owners.set(type, def.namespace);
        }
    }

    for (const def of defs) {
        const page = createWindowMessenger(def) as unknown as UntypedMessenger;
        const background = createExtensionMessenger(def) as unknown as UntypedMessenger;

        for (const [type, route] of Object.entries(def.routes)) {
            if (route === 'toBackground') {
                page.onMessage(type, async message => await background.sendMessage(type, message.data));
            } else if (route === 'toPage') {
                background.onMessage(type, async message => await page.sendMessage(type, message.data));
            }
        }
    }
}
