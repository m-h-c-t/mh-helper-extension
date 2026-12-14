import type { IMessageExemption } from '@scripts/hunt-recording/filter/interfaces';
import type { IntakeMessage } from '@scripts/types/mhct';

export class WinterSkyRaidExemption implements IMessageExemption {
    readonly description = 'Airship transitions in Winter Sky Raid';
    readonly property = 'stage';
    getExemptions(
        pre: IntakeMessage,
        post: IntakeMessage
    ): (keyof IntakeMessage)[] | null {
        if (pre.stage === 'Airship Destroyed' &&
            post.stage === 'Airship Intact' &&
            pre.mouse === 'Captain Crook') {
            return ['stage'];
        } else if (pre.stage === 'Airship Intact' &&
            post.stage === 'Airship Destroyed') {
            return ['stage'];
        }

        return null;
    }
}

export const winterSkyRaidExemptions = [
    new WinterSkyRaidExemption(),
];
