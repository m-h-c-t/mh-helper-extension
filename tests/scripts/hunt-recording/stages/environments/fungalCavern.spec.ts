import type { User } from '@scripts/types/hg';
import type { IntakeMessage } from '@scripts/types/mhct';

import { FungalCavernStager } from '@scripts/hunt-recording/stages/environments/fungalCavern';

describe('FungalCavernStager', () => {
    const stager = new FungalCavernStager();

    it('is for the Fungal Cavern environment', () => {
        expect(stager.environment).toBe('Fungal Cavern');
    });

    it('is gemology base stage if gemology base is armed', () => {
        const message = {} as IntakeMessage;
        const userPre = {
            base_name: 'Gemology Base',
        } as User;
        stager.addStage(message, userPre, {} as User, {});
        expect(message.stage).toBe('Gemology Base');
    });

    it('is not gemology stage if gemology base is not armed', () => {
        const message = {} as IntakeMessage;
        const userPre = {
            base_name: '',
        } as User;
        stager.addStage(message, userPre, {} as User, {});
        expect(message.stage).toBe('Not Gemology');
    });
});
