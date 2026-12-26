import { createFeature } from "@webiny/feature/api";
import { RootScheduledTasksTriggerFeature } from "@webiny/background-tasks/api/features/TriggerScheduledTasks/index.js";
import { ScheduledTasksEventBridgeHandler } from "~/scheduled/ScheduledTasksEventBridgeHandler.js";

// Only for the Lambda the daily EventBridge rule invokes. It also needs `EventBridgeInputType`.
export const ScheduledTasksAwsFeature = createFeature({
    name: "ScheduledTasksAws",
    register(container) {
        container.register(ScheduledTasksEventBridgeHandler);
        RootScheduledTasksTriggerFeature.register(container);
    }
});
