import { EntryAfterMoveEventHandler } from "@webiny/api-headless-cms/features/contentEntry/MoveEntry/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { cmsModelWatchId } from "~/api/domain/cmsWatchIds.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";

class OnEntryMovedHandlerClass implements EntryAfterMoveEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: EntryAfterMoveEventHandler.Event): Promise<void> {
        const { model } = event.payload;
        if (!isNavigationModel(model)) {
            return;
        }
        await this.watchTrigger.execute([cmsModelWatchId(model.modelId)]);
    }
}

export const OnEntryMovedHandler = EntryAfterMoveEventHandler.createImplementation({
    implementation: OnEntryMovedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
