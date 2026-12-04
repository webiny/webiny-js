import { ModelAfterDeleteEventHandler } from "@webiny/api-headless-cms/features/contentModel/DeleteModel/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { getCmsModelDefWatchIds } from "~/api/domain/cmsEntryWatchIds.js";

class OnModelDeletedHandlerClass implements ModelAfterDeleteEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: ModelAfterDeleteEventHandler.Event): Promise<void> {
        const { model } = event.payload;
        if (!isNavigationModel(model)) {
            return;
        }
        await this.watchTrigger.execute(getCmsModelDefWatchIds(model.modelId));
    }
}

export const OnModelDeletedHandler = ModelAfterDeleteEventHandler.createImplementation({
    implementation: OnModelDeletedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
