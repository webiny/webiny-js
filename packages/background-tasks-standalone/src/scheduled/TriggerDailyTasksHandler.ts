import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TriggerScheduledTasksUseCase } from "@webiny/background-tasks/api/features/TriggerScheduledTasks/index.js";
import { DailyTasksInputHandler } from "./DailyTasksInputHandler.js";

/**
 * Starts every task whose definition has `schedule: "daily"`, as the root tenant. The tasks do the
 * work; this only triggers them. Mirrors `ScheduledTasksEventBridgeHandler` on AWS.
 */
class TriggerDailyTasksHandlerImpl implements DailyTasksInputHandler.Interface {
    public constructor(
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async execute(): Promise<void> {
        const result = await this.tenantScopes.withRootTenant(async scope => {
            return await scope.resolve(TriggerScheduledTasksUseCase).execute("daily");
        });
        for (const failure of result.failed) {
            this.logger.error(
                { error: failure.error, definition: failure.definition },
                "Could not start a daily task."
            );
        }
    }
}

export const TriggerDailyTasksHandler = DailyTasksInputHandler.createImplementation({
    implementation: TriggerDailyTasksHandlerImpl,
    dependencies: [TenantScopes, Logger]
});
