import { EntryAfterRestoreFromBinEventHandler } from "@webiny/api-headless-cms/features/contentEntry/RestoreEntryFromBin/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { getCmsEntryWatchIds } from "~/api/domain/cmsEntryWatchIds.js";

class OnEntryRestoredHandlerClass implements EntryAfterRestoreFromBinEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterRestoreFromBinEventHandler.Event): Promise<void> {
        const { entry, model } = event.payload;
        if (!isNavigationModel(model)) {
            return;
        }
        await this.watchTrigger.execute(getCmsEntryWatchIds(entry.entryId, model.modelId));
    }
}

export const OnEntryRestoredHandler = EntryAfterRestoreFromBinEventHandler.createImplementation({
    implementation: OnEntryRestoredHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
