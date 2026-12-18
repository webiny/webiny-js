import { createFeature } from "@webiny/feature/api";
import { TriggerScheduledTasksUseCase } from "./TriggerScheduledTasksUseCase.js";
import { RootScheduledTasksTrigger } from "./RootScheduledTasksTrigger.js";

export const TriggerScheduledTasksFeature = createFeature({
    name: "TriggerScheduledTasks",
    register(container) {
        container.register(TriggerScheduledTasksUseCase);
    }
});

// For the host's root container, next to whatever calls it on a schedule.
export const RootScheduledTasksTriggerFeature = createFeature({
    name: "RootScheduledTasksTrigger",
    register(container) {
        container.register(RootScheduledTasksTrigger);
    }
});
