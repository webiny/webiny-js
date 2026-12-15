import { EntryAfterDeleteMultipleEventHandler } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { parseIdentifier } from "@webiny/utils";
import { CmsWatchIds } from "~/api/domain/CmsWatchIds.js";

class OnEntriesDeletedHandlerImpl implements EntryAfterDeleteMultipleEventHandler.Interface {
    constructor(private readonly watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterDeleteMultipleEventHandler.Event): Promise<void> {
        const { ids, model } = event.payload;
        if (!NavigationModel.isEligible(model)) {
            return;
        }
        const entryIds = ids.map(id => parseIdentifier(id).id);
        const entryWatchIds = entryIds.map(entryId => CmsWatchIds.entry(entryId));
        const uniqueEntryWatchIds = new Set(entryWatchIds);
        const modelWatchId = CmsWatchIds.model(model.modelId);
        await this.watchTrigger.execute([...uniqueEntryWatchIds, modelWatchId]);
    }
}

export const OnEntriesDeletedHandler = EntryAfterDeleteMultipleEventHandler.createImplementation({
    implementation: OnEntriesDeletedHandlerImpl,
    dependencies: [NavigationMenuWatchTrigger]
});
