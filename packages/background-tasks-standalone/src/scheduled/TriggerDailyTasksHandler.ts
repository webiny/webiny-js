import { RootScheduledTasksTrigger } from "@webiny/background-tasks/api/features/TriggerScheduledTasks/index.js";
import { DailyTasksInputHandler } from "./DailyTasksInputHandler.js";

class TriggerDailyTasksHandlerImpl implements DailyTasksInputHandler.Interface {
    public constructor(private readonly trigger: RootScheduledTasksTrigger.Interface) {}

    public async execute(): Promise<void> {
        await this.trigger.execute("daily");
    }
}

export const TriggerDailyTasksHandler = DailyTasksInputHandler.createImplementation({
    implementation: TriggerDailyTasksHandlerImpl,
    dependencies: [RootScheduledTasksTrigger]
});
