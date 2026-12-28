import { EntryAfterUnpublishEventHandler } from "@webiny/api-headless-cms/features/contentEntry/UnpublishEntry/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { CmsWatchIds } from "~/api/domain/CmsWatchIds.js";

class OnEntryUnpublishedHandlerImpl implements EntryAfterUnpublishEventHandler.Interface {
    constructor(private readonly watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterUnpublishEventHandler.Event): Promise<void> {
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

export const OnEntryUnpublishedHandler = EntryAfterUnpublishEventHandler.createImplementation({
    implementation: OnEntryUnpublishedHandlerImpl,
    dependencies: [NavigationMenuWatchTrigger]
});
