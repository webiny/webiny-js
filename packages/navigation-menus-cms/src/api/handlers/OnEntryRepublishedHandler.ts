import { EntryAfterRepublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/RepublishEntry/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { cmsEntryWatchId } from "~/api/domain/cmsWatchIds.js";
import { cmsModelWatchId } from "~/api/domain/cmsWatchIds.js";

class OnEntryRepublishedHandlerClass implements EntryAfterRepublishEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterRepublishEventHandler.Event): Promise<void> {
        const { entry, model } = event.payload;
        if (!isNavigationModel(model)) {
            return;
        }
        await this.watchTrigger.execute([
            cmsEntryWatchId(entry.entryId),
            cmsModelWatchId(model.modelId)
        ]);
    }
}

export const OnEntryRepublishedHandler = EntryAfterRepublishEventHandler.createImplementation({
    implementation: OnEntryRepublishedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
