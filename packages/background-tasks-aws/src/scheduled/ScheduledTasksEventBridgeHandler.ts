import type { EventBridgeEvent } from "@webiny/aws-sdk/types/index.js";
import type { InputContext } from "@webiny/api-kernel-core";
import type { NextFunction } from "@webiny/api-kernel-core";
import { EventBridgeInputHandler } from "@webiny/api-kernel-aws/abstractions/handlers/EventBridgeInputHandler.js";
import type { EventBridgeResult } from "@webiny/api-kernel-aws/abstractions/handlers/EventBridgeInputHandler.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TriggerScheduledTasksUseCase } from "@webiny/background-tasks/api/features/TriggerScheduledTasks/index.js";

// What the daily EventBridge rule in `project-aws` (`ApiGraphql`) sends.
export const DAILY_TASKS_DETAIL_TYPE = "WebinyDailyTasks";

/**
 * Starts every task whose definition has `schedule: "daily"`, as the root tenant. The tasks do the
 * work; this only triggers them. Any other EventBridge event goes on to the next handler.
 */
class ScheduledTasksEventBridgeHandlerImpl implements EventBridgeInputHandler.Interface {
    public constructor(
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async execute(
        inputCtx: InputContext<EventBridgeEvent<string, any>>,
        next: NextFunction
    ): Promise<EventBridgeResult> {
        if (inputCtx.input["detail-type"] !== DAILY_TASKS_DETAIL_TYPE) {
            return next();
        }

        const result = await this.tenantScopes.withRootTenant(async scope => {
            return await scope.resolve(TriggerScheduledTasksUseCase).execute("daily");
        });
        for (const failure of result.failed) {
            this.logger.error(
                { error: failure.error, definition: failure.definition },
                "Could not start a daily task."
            );
        }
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
    dependencies: [TenantScopes, Logger]
});
