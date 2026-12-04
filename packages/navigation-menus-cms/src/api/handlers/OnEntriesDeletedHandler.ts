import { EntryAfterDeleteMultipleEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { parseIdentifier } from "@webiny/utils";
import { cmsEntryWatchId, cmsModelWatchId } from "~/api/domain/cmsWatchIds.js";

class OnEntriesDeletedHandlerClass implements EntryAfterDeleteMultipleEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterDeleteMultipleEventHandler.Event): Promise<void> {
        const { ids, model } = event.payload;
        if (!isNavigationModel(model)) {
            return;
        }
        const entryIds = ids.map(id => parseIdentifier(id).id);
        await this.watchTrigger.execute([
            ...new Set(entryIds.map(cmsEntryWatchId)),
            cmsModelWatchId(model.modelId)
        ]);
    }
}

export const OnEntriesDeletedHandler = EntryAfterDeleteMultipleEventHandler.createImplementation({
    implementation: OnEntriesDeletedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
