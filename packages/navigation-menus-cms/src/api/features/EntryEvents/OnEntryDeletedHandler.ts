import { EntryAfterDeleteEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { CmsWatchIds } from "~/api/domain/CmsWatchIds.js";

class OnEntryDeletedHandlerClass implements EntryAfterDeleteEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterDeleteEventHandler.Event): Promise<void> {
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

export const OnEntryDeletedHandler = EntryAfterDeleteEventHandler.createImplementation({
    implementation: OnEntryDeletedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
