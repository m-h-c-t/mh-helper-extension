import { z } from 'zod';

import { questAfterwordAcresSchema } from './afterwordAcres';
import { questBalacksCoveSchema } from './balacksCove';
import { questBountifulBeanstalkSchema } from './bountifulBeanstalk';
import { questRiftBristleWoodsSchema } from './bristleWoodsRift';
import { questRiftBurroughsSchema } from './burroughsRift';
import { questCeruleanSkyportSchema } from './ceruleanSkyport';
import { questClawShotCitySchema } from './clawShotCity';
import { questConclusionCliffsSchema } from './conclusionCliffs';
import { questDraconicDepthsSchema } from './draconicDepths';
import { questEpilogueFallsSchema } from './epilogueFalls';
import { questFloatingIslandsSchema } from './floatingIslands';
import { questForbiddenGroveSchema } from './forbiddenGrove';
import { questForewordFarmSchema } from './forewordFarm';
import { questFortRoxSchema } from './fortRox';
import { questRiftFuromaSchema } from './furomaRift';
import { questTrainStationSchema } from './gnawnianExpressStation';
import { questHalloweenBoilingCauldronSchema } from './halloween';
import { questHarbourSchema } from './harbour';
import { questIcebergSchema } from './iceberg';
import { questIceFortressSchema } from './iceFortress';
import { questLabyrinthSchema } from './labyrinth';
import { questLivingGardenSchema } from './livingGarden';
import { questLostCitySchema } from './lostCity';
import { questLunarNewYearLanternSchema } from './lunarNewYear';
import { questMousoleumSchema } from './mousoleum';
import { questMoussuPicchuSchema } from './moussuPicchu';
import { questQuesoGeyserSchema } from './quesoGeyser';
import { questRelicHunterSchema } from './relicHunter';
import { questSandDunesSchema } from './sandDunes';
import { questSchoolOfSorcerySchema } from './schoolOfSorcery';
import { questSpringHuntSchema } from './springHunt';
import { questSunkenCitySchema } from './sunkenCity';
import { questSuperBrieFactorySchema } from './superBrieFactory';
import { questTableOfContentsSchema } from './tableOfContents';
import { questPollutionOutbreakSchema } from './toxicSpill';
import { questRiftValourSchema } from './valourRift';
import { questRiftWhiskerWoodsSchema } from './whiskerWoodsRift';
import { questWinterSkyRaidSchema } from './winterSkyRaid';
import { questAncientCitySchema } from './zokor';

export const questsSchema = z.object({
    QuestAfterwordAcres: questAfterwordAcresSchema.optional(),
    QuestAncientCity: questAncientCitySchema.optional(),
    QuestBalacksCove: questBalacksCoveSchema.optional(),
    QuestBountifulBeanstalk: questBountifulBeanstalkSchema.optional(),
    QuestCeruleanSkyport: questCeruleanSkyportSchema.optional(),
    QuestClawShotCity: questClawShotCitySchema.optional(),
    QuestConclusionCliffs: questConclusionCliffsSchema.optional(),
    QuestDraconicDepths: questDraconicDepthsSchema.optional(),
    QuestEpilogueFalls: questEpilogueFallsSchema.optional(),
    QuestFloatingIslands: questFloatingIslandsSchema.optional(),
    QuestForbiddenGrove: questForbiddenGroveSchema.optional(),
    QuestForewordFarm: questForewordFarmSchema.optional(),
    QuestFortRox: questFortRoxSchema.optional(),
    QuestHalloweenBoilingCauldron: questHalloweenBoilingCauldronSchema.optional(),
    QuestHarbour: questHarbourSchema.optional(),
    QuestIceberg: questIcebergSchema.optional(),
    QuestIceFortress: questIceFortressSchema.optional(),
    QuestLabyrinth: questLabyrinthSchema.optional(),
    QuestLivingGarden: questLivingGardenSchema.optional(),
    QuestLostCity: questLostCitySchema.optional(),
    QuestLunarNewYearLantern: questLunarNewYearLanternSchema.optional(),
    QuestMousoleum: questMousoleumSchema.optional(),
    QuestMoussuPicchu: questMoussuPicchuSchema.optional(),
    QuestPollutionOutbreak: questPollutionOutbreakSchema.optional(),
    QuestQuesoGeyser: questQuesoGeyserSchema.optional(),
    QuestRelicHunter: questRelicHunterSchema.optional(),
    QuestRiftBristleWoods: questRiftBristleWoodsSchema.optional(),
    QuestRiftBurroughs: questRiftBurroughsSchema.optional(),
    QuestRiftFuroma: questRiftFuromaSchema.optional(),
    QuestRiftValour: questRiftValourSchema.optional(),
    QuestRiftWhiskerWoods: questRiftWhiskerWoodsSchema.optional(),
    QuestSandDunes: questSandDunesSchema.optional(),
    QuestSchoolOfSorcery: questSchoolOfSorcerySchema.optional(),
    QuestSpringHunt: questSpringHuntSchema.optional(),
    QuestSunkenCity: questSunkenCitySchema.optional(),
    QuestSuperBrieFactory: questSuperBrieFactorySchema.optional(),
    QuestTableOfContents: questTableOfContentsSchema.optional(),
    QuestTrainStation: questTrainStationSchema.optional(),
    QuestWinterSkyRaid: questWinterSkyRaidSchema.optional(),
});

export type Quests = z.infer<typeof questsSchema>;

export * from './afterwordAcres';
export * from './balacksCove';
export * from './bountifulBeanstalk';
export * from './bristleWoodsRift';
export * from './burroughsRift';
export * from './clawShotCity';
export * from './conclusionCliffs';
export * from './draconicDepths';
export * from './epilogueFalls';
export * from './floatingIslands';
export * from './forbiddenGrove';
export * from './forewordFarm';
export * from './fortRox';
export * from './furomaRift';
export * from './gnawnianExpressStation';
export * from './halloween';
export * from './harbour';
export * from './iceFortress';
export * from './iceberg';
export * from './labyrinth';
export * from './livingGarden';
export * from './lostCity';
export * from './lunarNewYear';
export * from './mousoleum';
export * from './moussuPicchu';
export * from './quesoGeyser';
export * from './relicHunter';
export * from './sandDunes';
export * from './schoolOfSorcery';
export * from './springHunt';
export * from './sunkenCity';
export * from './superBrieFactory';
export * from './tableOfContents';
export * from './toxicSpill';
export * from './valourRift';
export * from './whiskerWoodsRift';
export * from './winterSkyRaid';
export * from './zokor';
