import { ModelAfterCreateEventHandler } from "@webiny/api-headless-cms/features/contentModel/CreateModel/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { CmsWatchIds } from "~/api/domain/CmsWatchIds.js";

class OnModelCreatedHandlerImpl implements ModelAfterCreateEventHandler.Interface {
    constructor(private readonly watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: ModelAfterCreateEventHandler.Event): Promise<void> {
        const { model } = event.payload;
        if (!NavigationModel.isEligible(model)) {
            return;
        }
        await this.watchTrigger.execute([CmsWatchIds.modelDef(model.modelId)]);
    }
}

export const OnModelCreatedHandler = ModelAfterCreateEventHandler.createImplementation({
    implementation: OnModelCreatedHandlerImpl,
    dependencies: [NavigationMenuWatchTrigger]
});
