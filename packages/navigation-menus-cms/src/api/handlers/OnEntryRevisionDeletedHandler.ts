import { EntryRevisionAfterDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntryRevision/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { getCmsEntryWatchIds } from "~/api/domain/cmsEntryWatchIds.js";

class OnEntryRevisionDeletedHandlerClass implements EntryRevisionAfterDeleteEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryRevisionAfterDeleteEventHandler.Event): Promise<void> {
        const { entry, model } = event.payload;
        if (!isNavigationModel(model) || entry.status !== "published") {
            return;
        }
        await this.watchTrigger.execute(getCmsEntryWatchIds(entry.entryId, model.modelId));
    }
}

export const OnEntryRevisionDeletedHandler =
    EntryRevisionAfterDeleteEventHandler.createImplementation({
        implementation: OnEntryRevisionDeletedHandlerClass,
        dependencies: [NavigationMenuWatchTrigger]
    });
