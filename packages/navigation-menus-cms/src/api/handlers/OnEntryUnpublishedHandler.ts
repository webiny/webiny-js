import { EntryAfterUnpublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { cmsEntryWatchId } from "~/api/domain/cmsWatchIds.js";
import { cmsModelWatchId } from "~/api/domain/cmsWatchIds.js";

class OnEntryUnpublishedHandlerClass implements EntryAfterUnpublishEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterUnpublishEventHandler.Event): Promise<void> {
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

export const OnEntryUnpublishedHandler = EntryAfterUnpublishEventHandler.createImplementation({
    implementation: OnEntryUnpublishedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
