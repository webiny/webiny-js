import { EntryAfterDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { getCmsEntryWatchIds } from "~/api/domain/cmsEntryWatchIds.js";

class OnEntryDeletedHandlerClass implements EntryAfterDeleteEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterDeleteEventHandler.Event): Promise<void> {
        const { entry, model } = event.payload;
        if (!isNavigationModel(model)) {
            return;
        }
        await this.watchTrigger.execute(getCmsEntryWatchIds(entry.entryId, model.modelId));
    }
}

export const OnEntryDeletedHandler = EntryAfterDeleteEventHandler.createImplementation({
    implementation: OnEntryDeletedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
