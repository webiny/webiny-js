import { ModelAfterUpdateEventHandler } from "@webiny/api-headless-cms/features/contentModel/UpdateModel/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { getCmsModelDefWatchIds } from "~/api/domain/cmsEntryWatchIds.js";

class OnModelUpdatedHandlerClass implements ModelAfterUpdateEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: ModelAfterUpdateEventHandler.Event): Promise<void> {
        const { model, original } = event.payload;
        if (!isNavigationModel(model) && !isNavigationModel(original)) {
            return;
        }
        await this.watchTrigger.execute(getCmsModelDefWatchIds(model.modelId));
    }
}

export const OnModelUpdatedHandler = ModelAfterUpdateEventHandler.createImplementation({
    implementation: OnModelUpdatedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
