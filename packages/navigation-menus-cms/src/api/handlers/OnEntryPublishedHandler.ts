import { EntryAfterPublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { cmsEntryWatchId } from "~/api/domain/cmsWatchIds.js";
import { cmsModelWatchId } from "~/api/domain/cmsWatchIds.js";

class OnEntryPublishedHandlerClass implements EntryAfterPublishEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterPublishEventHandler.Event): Promise<void> {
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

export const OnEntryPublishedHandler = EntryAfterPublishEventHandler.createImplementation({
    implementation: OnEntryPublishedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
