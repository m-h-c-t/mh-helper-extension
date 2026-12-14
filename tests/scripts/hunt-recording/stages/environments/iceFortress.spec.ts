import type { User } from '@scripts/types/hg';
import type { IntakeMessage } from '@scripts/types/mhct';

import { IceFortressStager } from '@scripts/hunt-recording/stages/environments/iceFortress';

describe('IceFortressStager', () => {
    it('adds boss stage (but not right now)', () => {
        const message = {
        } as IntakeMessage;
        const stager = new IceFortressStager();
        const userPre = {
            quests: {
                QuestIceFortress: {
                    shield: {
                        is_broken: true,
                    },
                },
            },
        } as User;
        stager.addStage(message, userPre, {} as User, {});

        expect(message.stage).not.toBe('Boss');
    });
});
