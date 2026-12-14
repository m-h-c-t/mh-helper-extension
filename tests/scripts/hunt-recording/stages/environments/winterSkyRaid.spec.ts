import type { User } from '@scripts/types/hg';
import type { IntakeMessage } from '@scripts/types/mhct';

import { WinterSkyRaidStager } from '@scripts/hunt-recording/stages/environments/winterSkyRaid';

describe('WinterSkyRaidStager', () => {
    it.each([
        {is_destroyed: true, expectedStage: 'Airship Destroyed'},
        {is_destroyed: false, expectedStage: 'Airship Intact'},
    ])('sets stage to $expectedStage when is_destroyed is $is_destroyed', ({is_destroyed, expectedStage}) => {
        const message = {} as IntakeMessage;
        const stager = new WinterSkyRaidStager();
        const userPre = {
            quests: {
                QuestWinterSkyRaid: {
                    airship: {is_destroyed},
                },
            },
        } as User;

        stager.addStage(message, userPre, {} as User, {});

        expect(message.stage).toBe(expectedStage);
    });

    it('does not set stage when quest is missing', () => {
        const message = {} as IntakeMessage;
        const stager = new WinterSkyRaidStager();

        stager.addStage(message, {quests: {}} as User, {} as User, {});

        expect(message.stage).toBeUndefined();
    });
});
