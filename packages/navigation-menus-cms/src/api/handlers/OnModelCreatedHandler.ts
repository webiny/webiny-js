import { ModelAfterCreateEventHandler } from "@webiny/api-headless-cms/features/contentModel/CreateModel/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/api-core/features/navigationMenus/index.js";
import { isNavigationModel } from "~/api/domain/isNavigationModel.js";
import { getCmsModelDefWatchIds } from "~/api/domain/cmsEntryWatchIds.js";

class OnModelCreatedHandlerClass implements ModelAfterCreateEventHandler.Interface {
    constructor(private watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: ModelAfterCreateEventHandler.Event): Promise<void> {
        const { model } = event.payload;
        if (!isNavigationModel(model)) {
            return;
        }
        await this.watchTrigger.execute(getCmsModelDefWatchIds(model.modelId));
    }
}

export const OnModelCreatedHandler = ModelAfterCreateEventHandler.createImplementation({
    implementation: OnModelCreatedHandlerClass,
    dependencies: [NavigationMenuWatchTrigger]
});
