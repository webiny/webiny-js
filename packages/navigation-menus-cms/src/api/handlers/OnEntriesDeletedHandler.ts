import { EntryAfterDeleteMultipleEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { parseIdentifier } from "@webiny/utils";
import { cmsEntryWatchId } from "~/api/domain/cmsWatchIds.js";
import { cmsModelWatchId } from "~/api/domain/cmsWatchIds.js";

class OnEntriesDeletedHandlerClass implements EntryAfterDeleteMultipleEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterDeleteMultipleEventHandler.Event): Promise<void> {
        const { ids, model } = event.payload;
        if (!isNavigationModel(model)) {
            return;
        }
        const entryIds = ids.map(id => parseIdentifier(id).id);
        const entryWatchIds = entryIds.map(cmsEntryWatchId);
        const uniqueEntryWatchIds = new Set(entryWatchIds);
        const modelWatchId = cmsModelWatchId(model.modelId);
        await this.watchTrigger.execute([...uniqueEntryWatchIds, modelWatchId]);
    }
}

export const OnEntriesDeletedHandler = EntryAfterDeleteMultipleEventHandler.createImplementation({
    implementation: OnEntriesDeletedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
