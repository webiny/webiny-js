import { createFeature } from "@webiny/feature/api";
import { StepFunctionService } from "~/service/StepFunctionService.js";
import { BackgroundTaskLambdaHandler } from "~/BackgroundTaskLambdaHandler.js";
import { ScheduledTasksEventBridgeHandler } from "~/scheduled/ScheduledTasksEventBridgeHandler.js";
import { RootScheduledTasksTriggerFeature } from "@webiny/background-tasks/api/features/TriggerScheduledTasks/index.js";

export const BackgroundTasksAwsFeature = createFeature({
    name: "BackgroundTasksAws",
    register(container) {
        container.register(BackgroundTaskLambdaHandler);
        container.register(StepFunctionService);
        // Register `EventBridgeInputType` too, or nothing dispatches the daily rule to this handler.
        container.register(ScheduledTasksEventBridgeHandler);
        RootScheduledTasksTriggerFeature.register(container);
    }
});
