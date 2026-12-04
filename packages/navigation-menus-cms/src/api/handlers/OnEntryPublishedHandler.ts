import { EntryAfterPublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/PublishEntry/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { getCmsEntryWatchIds } from "~/api/domain/cmsEntryWatchIds.js";

class OnEntryPublishedHandlerClass implements EntryAfterPublishEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterPublishEventHandler.Event): Promise<void> {
        const { entry, model } = event.payload;
        if (!isNavigationModel(model)) {
            return;
        }
        await this.watchTrigger.execute(getCmsEntryWatchIds(entry.entryId, model.modelId));
    }
}

export const OnEntryPublishedHandler = EntryAfterPublishEventHandler.createImplementation({
    implementation: OnEntryPublishedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
