import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { NAVIGATION_MENU_GROUP_REQUEST_MODEL_ID } from "~/api/domain/constants.js";

class NavigationMenuGroupRequestModelFactory implements ModelFactory.Interface {
    async execute(builder: ModelFactory.Builder) {
        const model = builder
            .private({
                modelId: NAVIGATION_MENU_GROUP_REQUEST_MODEL_ID,
                name: "Navigation Menu Group Request",
                lifecycleEvents: false
            })
            .tags(["$publishing:false", "$hidden:true"]);

        model.fields(fields => ({
            groupKey: fields.text().label("Group Key").required(),
            requestId: fields.text().label("Request ID"),
            deletedMenuIds: fields.text().label("Deleted Menu IDs"),
            touchedMenuIds: fields.text().label("Touched Menu IDs"),
            syncRequestedAt: fields.text().label("Sync Requested At"),
            syncSuggestedAt: fields.text().label("Sync Suggested At")
        }));

        return [model];
    }
}

export const NavigationMenuGroupRequestModel = ModelFactory.createImplementation({
    implementation: NavigationMenuGroupRequestModelFactory,
    dependencies: []
});
