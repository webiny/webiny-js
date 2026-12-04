import { EntryAfterUnpublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { getCmsEntryWatchIds } from "~/api/domain/cmsEntryWatchIds.js";

class OnEntryUnpublishedHandlerClass implements EntryAfterUnpublishEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterUnpublishEventHandler.Event): Promise<void> {
        const { entry, model } = event.payload;
        if (!isNavigationModel(model)) {
            return;
        }
        await this.watchTrigger.execute(getCmsEntryWatchIds(entry.entryId, model.modelId));
    }
}

export const OnEntryUnpublishedHandler = EntryAfterUnpublishEventHandler.createImplementation({
    implementation: OnEntryUnpublishedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
