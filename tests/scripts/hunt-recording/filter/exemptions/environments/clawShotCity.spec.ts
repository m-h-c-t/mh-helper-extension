import type { LoggerService } from '@scripts/services/logging';
import type { User } from '@scripts/types/hg';
import type { IntakeMessage } from '@scripts/types/mhct';

import { IntakeRejectionEngine } from '@scripts/hunt-recording/filter/engine';
import { ClawShotCityStager } from '@scripts/hunt-recording/stages/environments/clawShotCity';
import { getDefaultIntakeMessage, getDefaultUser } from '@tests/scripts/hunt-recording/filter/common';

describe('Claw Shot City exemptions', () => {
    let logger: LoggerService;
    let stager: ClawShotCityStager;
    let target: IntakeRejectionEngine;

    beforeEach(() => {
        logger = {} as LoggerService;
        stager = new ClawShotCityStager();
        target = new IntakeRejectionEngine(logger);

        logger.debug = vi.fn();
    });

    describe('validateMessage', () => {
        let preUser: User;
        let postUser: User;
        let preMessage: IntakeMessage;
        let postMessage: IntakeMessage;

        beforeEach(() => {
            preUser = {...getDefaultUser(), ...getClawShotCityUser()};
            postUser = {...getDefaultUser(), ...getClawShotCityUser()};
            preMessage = {...getDefaultIntakeMessage()};
            postMessage = {...getDefaultIntakeMessage()};
        });

        it('should accept transtion on bounty hunter catch', () => {
            preUser.quests.QuestClawShotCity = {map_active: false, has_wanted_poster: false};
            postUser.quests.QuestClawShotCity = {map_active: false, has_wanted_poster: true};
            preMessage.mouse = postMessage.mouse = 'Bounty Hunter';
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

    function getClawShotCityUser(): User {
        return {
            environment_name: 'Claw Shot City',
            quests: {
                QuestClawShotCity: {
                    map_active: false,
                    has_wanted_poster: false,
                },
            },
        } as User;
    }
});
