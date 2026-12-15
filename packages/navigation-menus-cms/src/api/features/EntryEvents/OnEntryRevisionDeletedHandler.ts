import { EntryRevisionAfterDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntryRevision/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { CmsWatchIds } from "~/api/domain/CmsWatchIds.js";

class OnEntryRevisionDeletedHandlerClass implements EntryRevisionAfterDeleteEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryRevisionAfterDeleteEventHandler.Event): Promise<void> {
        const { entry, model } = event.payload;
        if (!NavigationModel.isEligible(model) || entry.status !== "published") {
            return;
        }
        await this.watchTrigger.execute([
            CmsWatchIds.entry(entry.entryId),
            CmsWatchIds.model(model.modelId)
        ]);
    }
}

export const OnEntryRevisionDeletedHandler =
    EntryRevisionAfterDeleteEventHandler.createImplementation({
        implementation: OnEntryRevisionDeletedHandlerClass,
        dependencies: [NavigationMenuWatchTrigger]
    });
