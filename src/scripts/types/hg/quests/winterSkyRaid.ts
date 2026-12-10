import { z } from 'zod';

export const questWinterSkyRaidSchema = z.object({
    airship: z.object({
        is_destroyed: z.boolean()
    })
});

export type QuestWinterSkyRaid = z.infer<typeof questWinterSkyRaidSchema>;
