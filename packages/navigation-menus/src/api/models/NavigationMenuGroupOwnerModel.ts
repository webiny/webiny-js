import { ModelFactory } from "@webiny/api-headless-cms/features/modelBuilder/index.js";
import { NAVIGATION_MENU_GROUP_OWNER_MODEL_ID } from "~/api/domain/constants.js";

class NavigationMenuGroupOwnerModelFactory implements ModelFactory.Interface {
    async execute(builder: ModelFactory.Builder) {
        const model = builder
            .private({
                modelId: NAVIGATION_MENU_GROUP_OWNER_MODEL_ID,
                name: "Navigation Menu Group Owner",
                lifecycleEvents: false
            })
            .tags(["$publishing:false", "$hidden:true"]);

        model.fields(fields => ({
            groupKey: fields.text().label("Group Key").required(),
            ownerToken: fields.text().label("Owner Token"),
            buildTaskId: fields.text().label("Build Task ID"),
            heartbeatAt: fields.datetime().label("Heartbeat At"),
            everBuilt: fields.boolean().label("Ever Built"),
            slugConflict: fields.boolean().label("Slug Conflict"),
            handledRequestId: fields.text().label("Handled Request ID"),
            stoppedRequestId: fields.text().label("Stopped Request ID"),
            deletionsHandledAt: fields.text().label("Deletions Handled At"),
            buildErrors: fields.text().label("Build Errors"),
            syncHandledAt: fields.text().label("Sync Handled At"),
            syncErrors: fields.text().label("Sync Errors")
        }));

        return [model];
    }
}

export const NavigationMenuGroupOwnerModel = ModelFactory.createImplementation({
    implementation: NavigationMenuGroupOwnerModelFactory,
    dependencies: []
});
