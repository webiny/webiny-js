import type { EventBridgeEvent } from "@webiny/aws-sdk/types/index.js";
import type { InputContext } from "@webiny/api-kernel-core";
import type { NextFunction } from "@webiny/api-kernel-core";
import { EventBridgeInputHandler } from "@webiny/api-kernel-aws/abstractions/handlers/EventBridgeInputHandler.js";
import type { EventBridgeResult } from "@webiny/api-kernel-aws/abstractions/handlers/EventBridgeInputHandler.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/abstractions.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { SWEEP_STALE_SUMMARY_VALUES_TASK_ID } from "@webiny/activity-log/shared/constants.js";

// What the weekly EventBridge rule in `project-aws` (`ApiGraphql`) sends.
export const ACTIVITY_LOG_SWEEP_DETAIL_TYPE = "WebinyActivityLogSweep";

/**
 * Starts the activity log's stale-value sweep, as the root tenant. The sweep clears the content
 * values a record kept for a summary job that never ran (a Lambda timeout, a task that never
 * started). Activity records are kept as long as the entry, so without the sweep those values
 * would stay for as long. The task decides what is stale; this only starts it. Any other
 * EventBridge event goes on to the next handler.
 *
 * The rule fires in every project, but the task is there only where the activity log registered
 * it: licensed and mounted. Anywhere else there is nothing to sweep, so the invocation succeeds
 * without starting anything.
 */
class ActivityLogSweepEventBridgeHandlerImpl implements EventBridgeInputHandler.Interface {
    public constructor(private readonly tenantScopes: TenantScopes.Interface) {}

    public async execute(
        inputCtx: InputContext<EventBridgeEvent<string, any>>,
        next: NextFunction
    ): Promise<EventBridgeResult> {
        if (inputCtx.input["detail-type"] !== ACTIVITY_LOG_SWEEP_DETAIL_TYPE) {
            return next();
        }

        return await this.tenantScopes.withRootTenant<EventBridgeResult>(async scope => {
            const definitions = scope.resolveAll(TaskDefinition);
            const registered = definitions.some(definition => {
                return definition.id === SWEEP_STALE_SUMMARY_VALUES_TASK_ID;
            });
            if (!registered) {
                return {
                    success: true,
                    message: "The activity log is not enabled, so there is nothing to sweep."
                };
            }

            const result = await scope.resolve(TaskService).trigger({
                definition: SWEEP_STALE_SUMMARY_VALUES_TASK_ID
            });
            if (result.isFail()) {
                return {
                    success: false,
                    message: result.error.message
                };
            }

            return { success: true };
        });
    }
}

export const ActivityLogSweepEventBridgeHandler = EventBridgeInputHandler.createImplementation({
    implementation: ActivityLogSweepEventBridgeHandlerImpl,
    dependencies: [TenantScopes]
});
