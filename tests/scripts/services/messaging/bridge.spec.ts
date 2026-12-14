import { createWindowMessenger, defineBridge, registerBridges } from '@scripts/services/messaging/bridge';
import { defineWindowMessaging } from '@webext-core/messaging/page';

type Handler = (message: {data: unknown}) => unknown;

interface FakeMessenger {
    handlers: Map<string, Handler>;
    onMessage: ReturnType<typeof vi.fn>;
    sendMessage: ReturnType<typeof vi.fn>;
}

const fakes = vi.hoisted(() => {
    const make = (): FakeMessenger => {
        const handlers = new Map<string, Handler>();
        return {
            handlers,
            onMessage: vi.fn((type: string, handler: Handler) => {
                handlers.set(type, handler);
                return () => handlers.delete(type);
            }),
            sendMessage: vi.fn(),
        };
    };
    return {make, window: [] as FakeMessenger[], extension: [] as FakeMessenger[]};
});

vi.mock('@webext-core/messaging/page', () => ({
    defineWindowMessaging: vi.fn(() => {
        const m = fakes.make();
        fakes.window.push(m);
        return m;
    }),
}));

vi.mock('@webext-core/messaging', () => ({
    defineExtensionMessaging: vi.fn(() => {
        const m = fakes.make();
        fakes.extension.push(m);
        return m;
    }),
}));

interface TestMap {
    up(x: number): string;
    down(s: string): void;
    local(): number;
}

const def = defineBridge<TestMap>('ns-a', {up: 'toBackground', down: 'toPage', local: 'none'});

// Type-level checks (enforced by tsc): routes must be exhaustive and exact.
// @ts-expect-error missing 'local'
defineBridge<TestMap>('ns', {up: 'toBackground', down: 'toPage'});
// @ts-expect-error unknown key
defineBridge<TestMap>('ns', {up: 'toBackground', down: 'toPage', local: 'none', extra: 'none'});

describe('bridge', () => {
    beforeEach(() => {
        fakes.window.length = 0;
        fakes.extension.length = 0;
        vi.mocked(defineWindowMessaging).mockClear();
    });

    it('createWindowMessenger passes the namespace', () => {
        createWindowMessenger(def);

        expect(defineWindowMessaging).toHaveBeenCalledWith({namespace: 'ns-a'});
    });

    describe('registerBridges', () => {
        it('toBackground relay forwards page message to background', async () => {
            registerBridges([def]);
            const [win] = fakes.window;
            const [ext] = fakes.extension;

            await win.handlers.get('up')!({data: 5});

            expect(ext.sendMessage).toHaveBeenCalledWith('up', 5);
        });

        it('toBackground relay returns the background response', async () => {
            registerBridges([def]);
            const [win] = fakes.window;
            const [ext] = fakes.extension;
            ext.sendMessage.mockResolvedValue('ok');

            await expect(win.handlers.get('up')!({data: 5})).resolves.toBe('ok');
        });

        it('toPage relay forwards background message to page', async () => {
            registerBridges([def]);
            const [win] = fakes.window;
            const [ext] = fakes.extension;
            win.sendMessage.mockResolvedValue('page-result');

            await expect(ext.handlers.get('down')!({data: 'hi'})).resolves.toBe('page-result');
            expect(win.sendMessage).toHaveBeenCalledWith('down', 'hi');
        });

        it('none route registers no handlers', () => {
            registerBridges([def]);
            const [win] = fakes.window;
            const [ext] = fakes.extension;

            expect(win.handlers.has('local')).toBe(false);
            expect(ext.handlers.has('local')).toBe(false);
            expect(win.handlers.has('down')).toBe(false);
            expect(ext.handlers.has('up')).toBe(false);
        });

        it('throws on duplicate message type across bridges', () => {
            const other = defineBridge<{up(): void}>('ns-b', {up: 'toPage'});

            expect(() => registerBridges([def, other])).toThrow(/Duplicate bridged message type "up".*ns-a.*ns-b/);
            expect(fakes.window).toHaveLength(0);
            expect(fakes.extension).toHaveLength(0);
        });
    });
});
