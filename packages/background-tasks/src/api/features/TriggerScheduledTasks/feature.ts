import { createFeature } from "@webiny/feature/api";
import { TriggerScheduledTasksUseCase } from "./TriggerScheduledTasksUseCase.js";

export const TriggerScheduledTasksFeature = createFeature({
    name: "TriggerScheduledTasks",
    register(container) {
        container.register(TriggerScheduledTasksUseCase);
    }
});
