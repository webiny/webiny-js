import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { NAVIGATION_MENU_WATCH_MODEL_ID } from "~/api/domain/constants.js";

class NavigationMenuWatchModelFactory implements ModelFactory.Interface {
    async execute(builder: ModelFactory.Builder) {
        const model = builder
            .private({
                modelId: NAVIGATION_MENU_WATCH_MODEL_ID,
                name: "Navigation Menu Watch",
                lifecycleEvents: false
            })
            .tags(["$publishing:false", "$hidden:true"]);

        model.fields(fields => ({
            key: fields.text().label("Key").required(),
            values: fields.text().list().label("Values").defaultValue([])
        }));

        return [model];
    }
}

export const NavigationMenuWatchModel = ModelFactory.createImplementation({
    implementation: NavigationMenuWatchModelFactory,
    dependencies: []
});
