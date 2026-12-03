import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { NAVIGATION_MENU_SYNC_STATE_MODEL_ID } from "~/api/domain/constants.js";

class NavigationMenuSyncStateModelFactory implements ModelFactory.Interface {
    async execute(builder: ModelFactory.Builder) {
        const model = builder
            .private({
                modelId: NAVIGATION_MENU_SYNC_STATE_MODEL_ID,
                name: "Navigation Menu Sync State",
                lifecycleEvents: false
            })
            .tags(["$publishing:false", "$hidden:true"]);

        model.fields(fields => ({
            menuId: fields.text().label("Menu ID").required(),
            systemWatchIds: fields.text().list().label("System Watch IDs").defaultValue([])
        }));

        return [model];
    }
}

export const NavigationMenuSyncStateModel = ModelFactory.createImplementation({
    implementation: NavigationMenuSyncStateModelFactory,
    dependencies: []
});
