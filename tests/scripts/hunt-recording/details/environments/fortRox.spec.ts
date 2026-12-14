import type { User, JournalMarkup, QuestFortRox } from '@scripts/types/hg';
import type { IntakeMessage } from '@scripts/types/mhct';
import type { RecursivePartial } from '@tests/utility/types';

import { FortRoxDetailer } from '@scripts/hunt-recording/details/environments/fortRox';
import { UserBuilder } from '@tests/utility/builders';
import { mergician } from 'mergician';
import { mock } from 'vitest-mock-extended';

describe('FortRoxDetailer', () => {
    const message = mock<IntakeMessage>();
    const userPost = mock<User>();
    const journal = mock<JournalMarkup>();
    let user: User;
    let detailer: FortRoxDetailer;

    beforeEach(() => {
        user = new UserBuilder()
            .withQuests({
                QuestFortRox: {
                    current_phase: 'day',
                    tower_status: '',
                    fort: {
                        w: {
                            level: 0,
                            status: 'inactive'
                        },
                        b: {
                            level: 0,
                            status: 'inactive'
                        },
                        c: {
                            level: 0,
                            status: 'inactive'
                        },
                        m: {
                            level: 0,
                            status: 'inactive'
                        },
                        t: {
                            level: 0,
                            status: 'inactive'
                        }
                    }
                }
            })
            .build();
        detailer = new FortRoxDetailer();
    });

    describe('during night phase', () => {
        beforeEach(() => {
            user.quests.QuestFortRox = generateQuest({
                current_phase: 'night',
                current_stage: 'stage_two',
            });
        });

        describe('ballista effects', () => {
            it('should enable weakened weremice at level 1+', () => {
                user.quests.QuestFortRox!.fort.b.level = 1;

                const result = detailer.addDetails(message, user, userPost, journal);

                expect(result).toEqual(expect.objectContaining({
                    weakened_weremice: true,
                    can_autocatch_weremice: false,
                    autocatch_nightmancer: false,
                }));
            });

            it('should enable autocatch weremice at level 2+', () => {
                user.quests.QuestFortRox!.fort.b.level = 2;

                const result = detailer.addDetails(message, user, userPost, journal);

                expect(result).toEqual(expect.objectContaining({
                    weakened_weremice: true,
                    can_autocatch_weremice: true,
                    autocatch_nightmancer: false,
                }));
            });

            it('should enable autocatch nightmancer at level 3+', () => {
                user.quests.QuestFortRox!.fort.b.level = 3;

                const result = detailer.addDetails(message, user, userPost, journal);

                expect(result).toEqual(expect.objectContaining({
                    weakened_weremice: true,
                    can_autocatch_weremice: true,
                    autocatch_nightmancer: true,
                }));
            });
        });

        describe('cannon effects', () => {
            it('should enable weakened critters at level 1+', () => {
                user.quests.QuestFortRox!.fort.c.level = 1;

                const result = detailer.addDetails(message, user, userPost, journal);

                expect(result).toEqual(expect.objectContaining({
                    weakened_critters: true,
                    can_autocatch_critters: false,
                    autocatch_nightfire: false,
                }));
            });

            it('should enable autocatch critters at level 2+', () => {
                user.quests.QuestFortRox!.fort.c.level = 2;

                const result = detailer.addDetails(message, user, userPost, journal);

                expect(result).toEqual(expect.objectContaining({
                    weakened_critters: true,
                    can_autocatch_critters: true,
                    autocatch_nightfire: false,
                }));
            });

            it('should enable autocatch nightfire at level 3+', () => {
                user.quests.QuestFortRox!.fort.c.level = 3;

                const result = detailer.addDetails(message, user, userPost, journal);

                expect(result).toEqual(expect.objectContaining({
                    weakened_critters: true,
                    can_autocatch_critters: true,
                    autocatch_nightfire: true,
                }));
            });
        });

        it('should combine ballista and cannon effects', () => {
            user.quests.QuestFortRox!.fort.b.level = 3;
            user.quests.QuestFortRox!.fort.c.level = 2;

            const result = detailer.addDetails(message, user, userPost, journal);

            expect(result).toEqual(expect.objectContaining({
                weakened_weremice: true,
                can_autocatch_weremice: true,
                autocatch_nightmancer: true,
                weakened_critters: true,
                can_autocatch_critters: true,
                autocatch_nightfire: false,
            }));
        });
    });

    describe('during day/dawn phases', () => {
        beforeEach(() => {
            user.quests.QuestFortRox = generateQuest({
                current_phase: 'day',
            });
        });

        it('should not include night-specific effects', () => {
            user.quests.QuestFortRox!.fort.b.level = 3;
            user.quests.QuestFortRox!.fort.c.level = 3;

            const result = detailer.addDetails(message, user, userPost, journal);

            expect(result).not.toHaveProperty('weakened_weremice');
            expect(result).not.toHaveProperty('can_autocatch_weremice');
            expect(result).not.toHaveProperty('autocatch_nightmancer');
            expect(result).not.toHaveProperty('weakened_critters');
            expect(result).not.toHaveProperty('can_autocatch_critters');
            expect(result).not.toHaveProperty('autocatch_nightfire');
        });
    });

    describe('mage tower effects', () => {
        it('should enable autocatch when tower level 2+ and active', () => {
            user.quests.QuestFortRox!.tower_status = 'active level 2';
            user.quests.QuestFortRox!.fort.t.level = 2;

            const result = detailer.addDetails(message, user, userPost, journal);

            expect(result).toEqual(expect.objectContaining({
                can_autocatch_any: true,
            }));
        });

        it('should enable autocatch when tower level 3+', () => {
            user.quests.QuestFortRox!.tower_status = 'active level 3';
            user.quests.QuestFortRox!.fort.t.level = 3;

            const result = detailer.addDetails(message, user, userPost, journal);

            expect(result).toEqual(expect.objectContaining({
                can_autocatch_any: true,
            }));
        });

        it('should not enable autocatch when tower is inactive', () => {
            user.quests.QuestFortRox = generateQuest({
                tower_status: 'inactive',
                fort: {
                    t: {level: 3, status: 'inactive'}
                }
            });

            const result = detailer.addDetails(message, user, userPost, journal);

            expect(result).toEqual(expect.objectContaining({
                can_autocatch_any: false,
            }));
        });

        it('should not enable autocatch when tower level < 2', () => {
            user.quests.QuestFortRox = generateQuest({
                tower_status: 'active level 1',
                fort: {
                    t: {level: 1, status: 'active'}
                }
            });

            const result = detailer.addDetails(message, user, userPost, journal);

            expect(result).toEqual(expect.objectContaining({
                can_autocatch_any: false,
            }));
        });
    });

    it('should work during night with mage tower effects', () => {
        user.quests.QuestFortRox = generateQuest({
            current_phase: 'night',
            current_stage: 'stage_two',
            tower_status: 'active',
            fort: {
                b: {level: 2, status: 'active'},
                c: {level: 1, status: 'active'},
                t: {level: 3, status: 'active'},
            }
        });

        const result = detailer.addDetails(message, user, userPost, journal);

        expect(result).toEqual({
            weakened_weremice: true,
            can_autocatch_weremice: true,
            autocatch_nightmancer: false,
            weakened_critters: true,
            can_autocatch_critters: false,
            autocatch_nightfire: false,
            can_autocatch_any: true,
        });
    });

    function generateQuest(quest: RecursivePartial<QuestFortRox>): QuestFortRox {
        // @ts-expect-error - allowing partial for test generation
        return mergician({
            current_phase: 'day',
            tower_status: '',
            fort: {
                w: {level: 0, status: 'inactive'},
                b: {level: 0, status: 'inactive'},
                c: {level: 0, status: 'inactive'},
                m: {level: 0, status: 'inactive'},
                t: {level: 0, status: 'inactive'}
            }
        }, quest);
    }
});
