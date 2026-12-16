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
            systemWatchIds: fields.text().list().label("System Watch IDs").defaultValue([]),
            lastSyncedSourceHash: fields.text().label("Last Synced Source Hash"),
            pendingStamp: fields.text().label("Pending Stamp"),
            nextStamp: fields.text().label("Next Stamp"),
            adoptHandledAt: fields.datetime().label("Adopt Handled At"),
            systemSavedOn: fields.datetime().label("System Saved On"),
            systemWrites: fields.text().label("System Writes")
        }));

        return [model];
    }
}

export const NavigationMenuSyncStateModel = ModelFactory.createImplementation({
    implementation: NavigationMenuSyncStateModelFactory,
    dependencies: []
});
