import type { IStager } from '@scripts/hunt-recording/stages/stages.types';
import type { LoggerService } from '@scripts/services/logging';
import type { User } from '@scripts/types/hg';
import type { IntakeMessage } from '@scripts/types/mhct';

import { IntakeRejectionEngine } from '@scripts/hunt-recording/filter/engine';
import { IcebergStager } from '@scripts/hunt-recording/stages/environments/iceberg';
import { getDefaultIntakeMessage, getDefaultUser } from '@tests/scripts/hunt-recording/filter/common';

describe('Iceberg exemptions', () => {
    let logger: LoggerService;
    let stager: IStager;
    let target: IntakeRejectionEngine;

    beforeEach(() => {
        logger = {} as LoggerService;
        stager = new IcebergStager();
        target = new IntakeRejectionEngine(logger);

        logger.debug = vi.fn();
    });

    describe('validateMessage', () => {
        let preUser: User;
        let postUser: User;
        let preMessage: IntakeMessage;
        let postMessage: IntakeMessage;

        beforeEach(() => {
            preUser = {...getDefaultUser(), ...getIcebergUser()};
            postUser = {...getDefaultUser(), ...getIcebergUser()};
            preMessage = {...getDefaultIntakeMessage()};
            postMessage = {...getDefaultIntakeMessage()};
        });

        describe('generals', () => {
            it('should accept transition to generals stage', () => {
                preUser.quests.QuestIceberg = {current_phase: 'Treacherous Tunnels'};
                postUser.quests.QuestIceberg = {current_phase: 'General'};
                preMessage.mouse = postMessage.mouse = 'Polar Bear';
                calculateStage();

                const valid = target.validateMessage(preMessage, postMessage);

                expect(valid).toBe(true);
            });

            it('should accept after general catch', () => {
                preUser.quests.QuestIceberg = {current_phase: 'General'};
                postUser.quests.QuestIceberg = {current_phase: 'Brutal Bulwark'};
                preMessage.mouse = postMessage.mouse = 'General Drheller';
                calculateStage();

                const valid = target.validateMessage(preMessage, postMessage);

                expect(valid).toBe(true);
            });
        });

        describe('icewing', () => {
            it('should accept transition to generals stage', () => {
                preUser.quests.QuestIceberg = {current_phase: 'General'};
                postUser.quests.QuestIceberg = {current_phase: 'Icewing\'s Lair'};
                preMessage.mouse = postMessage.mouse = 'Princess Fist';
                calculateStage();

                const valid = target.validateMessage(preMessage, postMessage);

                expect(valid).toBe(true);
            });

            it('should accept after Icewing catch', () => {
                preUser.quests.QuestIceberg = {current_phase: 'Icewing\'s Lair'};
                postUser.quests.QuestIceberg = {current_phase: 'Hidden Depths'};
                preMessage.mouse = postMessage.mouse = 'Icewing';
                calculateStage();

                const valid = target.validateMessage(preMessage, postMessage);

                expect(valid).toBe(true);
            });
        });

        describe('deep', () => {
            it('should accept transition on deep catch', () => {
                preMessage.location = {name: 'Iceberg', id: 0};
                postMessage.location = {name: 'Slushy Shoreline', id: 0};
                preMessage.mouse = postMessage.mouse = 'Deep';

                const valid = target.validateMessage(preMessage, postMessage);

                expect(valid).toBe(true);
            });
        });

        /** Sets the pre and post message stage based on current pre and post user */
        function calculateStage() {
            stager.addStage(preMessage, preUser, {} as User, {});
            stager.addStage(postMessage, postUser, {} as User, {});
        }
    });

    function getIcebergUser(): User {
        return {
            environment_name: 'Iceberg',
            quests: {
                QuestIceberg: {
                    current_phase: 'Treacherous Tunnels',
                },
            },
        } as User;
    }
});
