import { EntryAfterRepublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { CmsWatchIds } from "~/api/domain/CmsWatchIds.js";

class OnEntryRepublishedHandlerImpl implements EntryAfterRepublishEventHandler.Interface {
    constructor(private readonly watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterRepublishEventHandler.Event): Promise<void> {
        const { entry, model } = event.payload;
        if (!NavigationModel.isEligible(model)) {
            return;
        }
        await this.watchTrigger.execute([
            CmsWatchIds.entry(entry.entryId),
            CmsWatchIds.model(model.modelId)
        ]);
    }
}

export const OnEntryRepublishedHandler = EntryAfterRepublishEventHandler.createImplementation({
    implementation: OnEntryRepublishedHandlerImpl,
    dependencies: [NavigationMenuWatchTrigger]
});
