import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { NAVIGATION_SETTINGS_MODEL_ID } from "~/api/domain/constants.js";

class NavigationSettingsModelFactory implements ModelFactory.Interface {
    async execute(builder: ModelFactory.Builder) {
        const model = builder
            .private({
                modelId: NAVIGATION_SETTINGS_MODEL_ID,
                name: "Navigation Settings",
                lifecycleEvents: false
            })
            .tags(["$publishing:false", "$hidden:true"])
            .singleEntry();

        model.fields(fields => ({
            global: fields.text().label("Global").compress(),
            languages: fields.text().label("Languages").compress()
        }));

        return [model];
    }
}

export const NavigationSettingsModel = ModelFactory.createImplementation({
    implementation: NavigationSettingsModelFactory,
    dependencies: []
});
