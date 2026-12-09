import type { Environment } from 'vitest/runtime';

import { builtinEnvironments } from 'vitest/runtime';

const fetchGlobals = ['fetch', 'Request', 'Response', 'Headers', 'FormData', 'AbortController', 'AbortSignal'] as const;

/**
 * happy-dom, but with Node's fetch API.
 *
 * happy-dom's Response loses its body when mswjs clones it for 'response' listeners.
 */
export default {
    ...builtinEnvironments['happy-dom'],
    name: 'happy-dom-native-fetch',
    async setup(global, options) {
        const descriptors = fetchGlobals.map(key => [key, Object.getOwnPropertyDescriptor(global, key)!] as const);
        const environment = await builtinEnvironments['happy-dom'].setup(global, options);

        for (const [key, descriptor] of descriptors) {
            Object.defineProperty(global, key, descriptor);
        }

        // Browsers resolve relative urls against the page, but Node's Request rejects them.
        const NodeRequest = globalThis.Request;
        globalThis.Request = class extends NodeRequest {
            constructor(input: RequestInfo | URL, init?: RequestInit) {
                super(typeof input === 'string' ? new URL(input, globalThis.location.href) : input, init);
            }
        };

        return environment;
    },
} satisfies Environment;
