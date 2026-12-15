import { ModelAfterUpdateEventHandler } from "@webiny/api-headless-cms/features/contentModel/UpdateModel/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { CmsWatchIds } from "~/api/domain/CmsWatchIds.js";

class OnModelUpdatedHandlerImpl implements ModelAfterUpdateEventHandler.Interface {
    constructor(private readonly watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: ModelAfterUpdateEventHandler.Event): Promise<void> {
        const { model, original } = event.payload;
        if (!NavigationModel.isEligible(model) && !NavigationModel.isEligible(original)) {
            return;
        }
        await this.watchTrigger.execute([CmsWatchIds.modelDef(model.modelId)]);
    }
}

export const OnModelUpdatedHandler = ModelAfterUpdateEventHandler.createImplementation({
    implementation: OnModelUpdatedHandlerImpl,
    dependencies: [NavigationMenuWatchTrigger]
});
