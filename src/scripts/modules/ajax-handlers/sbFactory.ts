import type { LoggerService } from '@scripts/services/logging';
import type { SubmissionService } from '@scripts/services/submission.service';
import type { HgItem } from '@scripts/types/mhct';

import { CustomConvertibleIds as Ids } from '@scripts/util/constants';

import { ValidatedAjaxSuccessHandler } from './ajaxSuccessHandler';
import { type VendingMachinePurchaseType, type VendingMachineResponse, vendingMachineResponseSchema } from './sbFactory.types';

export class SBFactoryAjaxHandler extends ValidatedAjaxSuccessHandler<typeof vendingMachineResponseSchema> {
    readonly name = 'SB Factory';
    readonly schema = vendingMachineResponseSchema;

    /**
     * Create a new instance of SuperBrieFactoryHandler
     * @param logger logger to log events
     * @param submissionService service to submit convertibles to mhct
     */
    constructor(
        logger: LoggerService,
        private readonly submissionService: SubmissionService
    ) {
        super(logger);
    }

    /**
     * Determine if given url applies to this handler
     * @param url The url where the ajax reponse originated
     * @returns True if this handler applies, otherwise false
     */
    match(url: string): boolean {
        return url.includes('mousehuntgame.com/managers/ajax/events/birthday_factory.php');
    }

    /**
     * Record Birthday snack pack submissions as convertibles in MHCT
     * @param responseJSON Validated HitGrab ajax response from vending machine.
     */
    protected async validatedExecute(responseJSON: VendingMachineResponse): Promise<void> {
        const purchase = responseJSON.vending_machine_purchase;

        if (!purchase) {
            this.logger.debug('Skipped snack pack submission as this isn\'t a vending purchase');
            return;
        }

        if (purchase.type == null) {
            this.logger.debug('Skipped Bday snack pack submission due to unhandled XHR structure');
            this.logger.warn('Unable to parse bday response', {responseJSON});
            return;
        }

        // Convert pack code names to made-up internal identifiers
        const packs: Record<VendingMachinePurchaseType, number> = {
            larry_starter_mix_snack_pack: Ids.LarryStarterMixSnackPack,
            tribal_crunch_snack_pack: Ids.TribalCrunchSnackPack,
            wild_west_ranch_rings_snack_pack: Ids.WildWestRanchRingsSnackPack,
            sandy_bert_bites_snack_pack: Ids.SandyBertBitesSnackPack,
            hollow_heights_party_pack_snack_pack: Ids.HollowHeightsPartyPackSnackPack,
            riftios_snack_pack: Ids.RiftiosSnackPack,
            story_seeds_snack_pack: Ids.StorySeedsSnackPack,
            fantasy_fizz_snack_pack: Ids.FantasyFizzSnackPack,
            finale_feast_snack_pack: Ids.FinaleFeastSnackPack,
        };

        if (!(purchase.type in packs)) {
            this.logger.warn('Unsupported snack pack type', {vending_machine_purchase: purchase});
            return;
        }

        const convertible: HgItem = {
            id: packs[purchase.type],
            name: purchase.type,
            quantity: purchase.quantity,
        };

        if (responseJSON.inventory == null || Array.isArray(responseJSON.inventory)) {
            // inventory can be emtpy array [], which is unsupported
            this.logger.warn('Vending machine inventory response was undefined or an array', {responseJSON});
            return;
        }

        const inventory = responseJSON.inventory;
        const items: HgItem[] = [];

        try {
            purchase.items.forEach((item) => {
                const inventoryItem = Object.values(inventory).find(i => i.name == item.name);
                if (inventoryItem == null) {
                    this.logger.debug('Snack pack item missing from inventory', {inventory, item});
                    throw new Error(`Snack pack item ${item.name} wasn't found in inventory response.`);
                }

                items.push({
                    id: inventoryItem.item_id,
                    name: item.name,
                    quantity: item.quantity,
                });
            });
        } catch (error) {
            this.logger.warn((error as Error).toString());
            return;
        }

        this.logger.debug('SBFactoryAjaxHandler submitting snack pack', {convertible, items});
        await this.submissionService.submitEventConvertible(convertible, items);
    }
}
