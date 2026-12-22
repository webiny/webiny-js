import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { NAVIGATION_MENU_MODEL_ID } from "~/api/domain/constants.js";

class NavigationMenuModelFactory implements ModelFactory.Interface {
    async execute(builder: ModelFactory.Builder) {
        const model = builder
            .private({
                modelId: NAVIGATION_MENU_MODEL_ID,
                name: "Navigation Menu",
                lifecycleEvents: false
            })
            .tags(["$hidden:true"]);

        model.fields(fields => ({
            title: fields
                .text()
                .label("Title")
                .required()
                .maxLength(200, "Title must be at most 200 characters long."),
            language: fields.text().label("Language"),
            nodes: fields.text().label("Nodes").compress(),
            settings: fields.text().label("Settings").compress(),
            systemStamp: fields.text().label("System Stamp")
        }));

        return [model];
    }
}

export const NavigationMenuModel = ModelFactory.createImplementation({
    implementation: NavigationMenuModelFactory,
    dependencies: []
});
