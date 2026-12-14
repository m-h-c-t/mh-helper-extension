import { type User } from '@scripts/types/hg';
import { type QuestWinterSkyRaid } from '@scripts/types/hg/quests/winterSkyRaid';
import { type IntakeMessage } from '@scripts/types/mhct';

import { type IStager } from '../stages.types';

export class WinterSkyRaidStager implements IStager {
    readonly environment: string = 'Winter Sky Raid';

    addStage(message: IntakeMessage, userPre: User, userPost: User, journal: unknown): void {
        const quest: QuestWinterSkyRaid | undefined = userPre.quests.QuestWinterSkyRaid;

        if (quest == null) {
            return;
        }

        if (quest.airship.is_destroyed) {
            message.stage = 'Airship Destroyed';
        } else {
            message.stage = 'Airship Intact';
        }
    }
}
