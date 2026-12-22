import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { NAVIGATION_MENU_BUILD_MODEL_ID } from "~/api/domain/constants.js";

class NavigationMenuBuildModelFactory implements ModelFactory.Interface {
    async execute(builder: ModelFactory.Builder) {
        const model = builder
            .private({
                modelId: NAVIGATION_MENU_BUILD_MODEL_ID,
                name: "Navigation Menu Build",
                lifecycleEvents: false
            })
            .tags(["$publishing:false", "$hidden:true"]);

        model.fields(fields => ({
            menuId: fields.text().label("Menu ID").required(),
            groupId: fields.text().label("Group ID").required(),
            slug: fields.text().label("Slug").required(),
            language: fields.text().label("Language"),
            fingerprint: fields.text().label("Fingerprint").compress(),
            resolvedNodes: fields.text().label("Resolved Nodes").compress(),
            nodeIssues: fields.text().label("Node Issues").compress(),
            generatedWatchIds: fields.text().list().label("Generated Watch IDs").defaultValue([]),
            targetTitles: fields.text().label("Target Titles").compress(),
            builtAt: fields.datetime().label("Built At")
        }));

        return [model];
    }
}

export const NavigationMenuBuildModel = ModelFactory.createImplementation({
    implementation: NavigationMenuBuildModelFactory,
    dependencies: []
});
