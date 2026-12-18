import type { EventBridgeEvent } from "@webiny/aws-sdk/types/index.js";
import type { InputContext } from "@webiny/api-kernel-core";
import type { NextFunction } from "@webiny/api-kernel-core";
import { EventBridgeInputHandler } from "@webiny/api-kernel-aws/abstractions/handlers/EventBridgeInputHandler.js";
import type { EventBridgeResult } from "@webiny/api-kernel-aws/abstractions/handlers/EventBridgeInputHandler.js";
import { RootScheduledTasksTrigger } from "@webiny/background-tasks/api/features/TriggerScheduledTasks/index.js";

// Must match the `detailType` of the daily rule in `project-aws` (`ApiGraphql`).
const DAILY_TASKS_DETAIL_TYPE = "WebinyDailyTasks";

class ScheduledTasksEventBridgeHandlerImpl implements EventBridgeInputHandler.Interface {
    public constructor(private readonly trigger: RootScheduledTasksTrigger.Interface) {}

    public async execute(
        inputCtx: InputContext<EventBridgeEvent<string, any>>,
        next: NextFunction
    ): Promise<EventBridgeResult> {
        if (inputCtx.input["detail-type"] !== DAILY_TASKS_DETAIL_TYPE) {
            return next();
        }

        const result = await this.trigger.execute("daily");
        if (result.failed.length > 0) {
            const definitions = result.failed.map(failure => failure.definition).join(", ");
            return {
                success: false,
                message: `Could not start the daily tasks: ${definitions}.`
            };
        }

        return { success: true };
    }
}

export const ScheduledTasksEventBridgeHandler = EventBridgeInputHandler.createImplementation({
    implementation: ScheduledTasksEventBridgeHandlerImpl,
    dependencies: [RootScheduledTasksTrigger]
});
