import { ModelAfterCreateFromEventHandler } from "@webiny/api-headless-cms/features/contentModel/CreateModelFrom/index.js";
import { NavigationMenuWatchTrigger } from "@webiny/navigation-menus/api/contracts/index.js";
import { NavigationModel } from "~/api/domain/NavigationModel.js";
import { CmsWatchIds } from "~/api/domain/CmsWatchIds.js";

class OnModelCreatedFromHandlerImpl implements ModelAfterCreateFromEventHandler.Interface {
    constructor(private readonly watchTrigger: NavigationMenuWatchTrigger.Interface) {}

    async handle(event: ModelAfterCreateFromEventHandler.Event): Promise<void> {
        const { model } = event.payload;
        if (!NavigationModel.isEligible(model)) {
            return;
        }
        await this.watchTrigger.execute([CmsWatchIds.modelDef(model.modelId)]);
    }
}

export const OnModelCreatedFromHandler = ModelAfterCreateFromEventHandler.createImplementation({
    implementation: OnModelCreatedFromHandlerImpl,
    dependencies: [NavigationMenuWatchTrigger]
});
