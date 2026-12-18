import type { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { RootScheduledTasksTrigger as Abstraction } from "./abstractions.js";
import { TriggerScheduledTasksUseCase } from "./abstractions.js";

class RootScheduledTasksTriggerImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async execute(
        schedule: TaskDefinition.Schedule
    ): Promise<TriggerScheduledTasksUseCase.Result> {
        const result = await this.tenantScopes.withRootTenant(async scope => {
            return await scope.resolve(TriggerScheduledTasksUseCase).execute(schedule);
        });
        for (const failure of result.failed) {
            this.logger.error(
                { error: failure.error, definition: failure.definition, schedule },
                "Could not start a scheduled task."
            );
        }
        return result;
    }
}

export const RootScheduledTasksTrigger = Abstraction.createImplementation({
    implementation: RootScheduledTasksTriggerImpl,
    dependencies: [TenantScopes, Logger]
});
