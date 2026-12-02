import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { NAVIGATION_MENU_SETTINGS_MODEL_ID } from "~/api/domain/constants.js";

class NavigationMenuSettingsModelFactory implements ModelFactory.Interface {
    async execute(builder: ModelFactory.Builder) {
        const model = builder
            .private({
                modelId: NAVIGATION_MENU_SETTINGS_MODEL_ID,
                name: "Navigation Menu Settings",
                lifecycleEvents: false
            })
            .tags(["$publishing:false", "$hidden:true"]);

        model.fields(fields => ({
            menuId: fields.text().label("Menu ID").required(),
            groupId: fields.text().label("Group ID").required(),
            source: fields.text().label("Source"),
            syncMode: fields.text().label("Sync Mode"),
            editorWatchIds: fields.text().list().label("Editor Watch IDs").defaultValue([]),
            clonedSourceHash: fields.text().label("Cloned Source Hash"),
            adoptRequestedAt: fields.datetime().label("Adopt Requested At")
        }));

        return [model];
    }
}

export const NavigationMenuSettingsModel = ModelFactory.createImplementation({
    implementation: NavigationMenuSettingsModelFactory,
    dependencies: []
});
