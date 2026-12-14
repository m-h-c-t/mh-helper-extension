import type { LoggerService } from '@scripts/services/logging';
import type { IntakeMessage } from '@scripts/types/mhct';

import { IntakeRejectionEngine } from '@scripts/hunt-recording/filter/engine';

import { getDefaultIntakeMessage } from '../common';

describe('Global Exemptions', () => {
    let logger: LoggerService;
    let target: IntakeRejectionEngine;

    beforeEach(() => {
        logger = {} as LoggerService;
        target = new IntakeRejectionEngine(logger);

        logger.debug = vi.fn();
    });

    describe('validateMessage', () => {
        let preMessage: IntakeMessage;
        let postMessage: IntakeMessage;

        beforeEach(() => {
            preMessage = getDefaultIntakeMessage();
            postMessage = getDefaultIntakeMessage();
        });

        it('should accept when cheese runs out', () => {
            preMessage.cheese = {
                id: 42,
                name: 'The Most Amazing',
            };

            postMessage.cheese = {
                id: 0,
                name: '',
            };

            const valid = target.validateMessage(preMessage, postMessage);

            expect(valid).toBe(true);
        });

        it('should accept when charms runs out', () => {
            preMessage.charm = {
                id: 43,
                name: 'The First',
            };

            postMessage.charm = {
                id: 0,
                name: '',
            };

            const valid = target.validateMessage(preMessage, postMessage);

            expect(valid).toBe(true);
        });
    });
});
