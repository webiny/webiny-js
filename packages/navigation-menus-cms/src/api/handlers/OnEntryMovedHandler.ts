import { EntryAfterMoveEventHandler } from "@webiny/api-headless-cms/features/contentEntry/MoveEntry/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { CmsWatchIds } from "~/api/domain/CmsWatchIds.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";

class OnEntryMovedHandlerClass implements EntryAfterMoveEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterMoveEventHandler.Event): Promise<void> {
        const { model } = event.payload;
        if (!NavigationModel.isEligible(model)) {
            return;
        }
        await this.watchTrigger.execute([CmsWatchIds.model(model.modelId)]);
    }
}

export const OnEntryMovedHandler = EntryAfterMoveEventHandler.createImplementation({
    implementation: OnEntryMovedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
