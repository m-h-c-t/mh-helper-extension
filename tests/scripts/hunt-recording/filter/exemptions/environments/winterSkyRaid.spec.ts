import type { LoggerService } from '@scripts/services/logging';
import type { User } from '@scripts/types/hg';
import type { IntakeMessage } from '@scripts/types/mhct';

import { IntakeRejectionEngine } from '@scripts/hunt-recording/filter/engine';
import { WinterSkyRaidStager } from '@scripts/hunt-recording/stages/environments/winterSkyRaid';
import { getDefaultIntakeMessage, getDefaultUser } from '@tests/scripts/hunt-recording/filter/common';

describe('Winter Sky Raid exemptions', () => {
    let logger: LoggerService;
    let stager: WinterSkyRaidStager;
    let target: IntakeRejectionEngine;

    beforeEach(() => {
        logger = {} as LoggerService;
        stager = new WinterSkyRaidStager();
        target = new IntakeRejectionEngine(logger);

        logger.debug = vi.fn();
    });

    describe('validateMessage', () => {
        let preUser: User;
        let postUser: User;
        let preMessage: IntakeMessage;
        let postMessage: IntakeMessage;

        beforeEach(() => {
            preUser = {...getDefaultUser(), ...getWinterSkyRaidUser()};
            postUser = {...getDefaultUser(), ...getWinterSkyRaidUser()};
            preMessage = {...getDefaultIntakeMessage()};
            postMessage = {...getDefaultIntakeMessage()};
        });

        it('should accept when no transitions', () => {
            if (preUser.quests.QuestWinterSkyRaid && postUser.quests.QuestWinterSkyRaid) {
                preUser.quests.QuestWinterSkyRaid.airship.is_destroyed = false;
                postUser.quests.QuestWinterSkyRaid.airship.is_destroyed = false;
            } else {
                expect(false).toBe(true);
            }
            calculateStage();

            const valid = target.validateMessage(preMessage, postMessage);

            expect(valid).toBe(true);
        });

        it('should accept transition on destroying the airship', () => {
            if (preUser.quests.QuestWinterSkyRaid && postUser.quests.QuestWinterSkyRaid) {
                preUser.quests.QuestWinterSkyRaid.airship.is_destroyed = false;
                postUser.quests.QuestWinterSkyRaid.airship.is_destroyed = true;
            } else {
                expect(false).toBe(true);
            }
            calculateStage();

            const valid = target.validateMessage(preMessage, postMessage);

            expect(valid).toBe(true);
        });

        it('should accept transition on catching Captain Crook', () => {
            if (preUser.quests.QuestWinterSkyRaid && postUser.quests.QuestWinterSkyRaid) {
                preUser.quests.QuestWinterSkyRaid.airship.is_destroyed = true;
                postUser.quests.QuestWinterSkyRaid.airship.is_destroyed = false;
            } else {
                expect(false).toBe(true);
            }
            preMessage.mouse = postMessage.mouse = 'Captain Crook';
            calculateStage();

            const valid = target.validateMessage(preMessage, postMessage);

            expect(valid).toBe(true);
        });
        /** Sets the pre and post message stage based on current pre and post user */
        function calculateStage() {
            stager.addStage(preMessage, preUser, {} as User, {});
            stager.addStage(postMessage, postUser, {} as User, {});
        }
    });

    function getWinterSkyRaidUser(): User {
        return {
            environment_name: 'Winter Sky Raid',
            quests: {
                QuestWinterSkyRaid: {
                    airship: {is_destroyed: false},
                },
            },
        } as User;
    }
});
