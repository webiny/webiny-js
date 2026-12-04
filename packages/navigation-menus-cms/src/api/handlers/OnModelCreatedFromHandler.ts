import { ModelAfterCreateFromEventHandler } from "@webiny/api-headless-cms/features/contentModel/CreateModelFrom/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { cmsModelDefWatchId } from "~/api/domain/cmsWatchIds.js";

class OnModelCreatedFromHandlerClass implements ModelAfterCreateFromEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: ModelAfterCreateFromEventHandler.Event): Promise<void> {
        const { model } = event.payload;
        if (!isNavigationModel(model)) {
            return;
        }
        await this.watchTrigger.execute([cmsModelDefWatchId(model.modelId)]);
    }
}

export const OnModelCreatedFromHandler = ModelAfterCreateFromEventHandler.createImplementation({
    implementation: OnModelCreatedFromHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
