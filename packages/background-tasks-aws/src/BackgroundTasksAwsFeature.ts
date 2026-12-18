import { createFeature } from "@webiny/feature/api";
import { StepFunctionService } from "~/service/StepFunctionService.js";
import { BackgroundTaskLambdaHandler } from "~/BackgroundTaskLambdaHandler.js";
import { ScheduledTasksEventBridgeHandler } from "~/scheduled/ScheduledTasksEventBridgeHandler.js";

export const BackgroundTasksAwsFeature = createFeature({
    name: "BackgroundTasksAws",
    register(container) {
        container.register(BackgroundTaskLambdaHandler);
        container.register(StepFunctionService);
        // The daily EventBridge rule. Register `EventBridgeInputType` too, or nothing dispatches it.
        container.register(ScheduledTasksEventBridgeHandler);
    }
});
