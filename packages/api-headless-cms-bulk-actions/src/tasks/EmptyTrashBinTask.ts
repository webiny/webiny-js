import type { IEmptyTrashBinsInput } from "~/types.js";
import type { IEmptyTrashBinsOutput } from "~/types.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { ListTenantsUseCase } from "@webiny/api-core/features/tenancy/ListTenants/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { ListModelsUseCase } from "@webiny/api-headless-cms/features/contentModel/ListModels/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { ListDeletedEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";

const calculateDateTimeString = () => {
    // Retrieve the retention period from the environment variable WEBINY_TRASH_BIN_RETENTION_PERIOD_DAYS,
    // or default to 90 days if not set or set to 0.
    const retentionPeriodFromEnv = process.env["WEBINY_TRASH_BIN_RETENTION_PERIOD_DAYS"];
    const retentionPeriod =
        retentionPeriodFromEnv && Number(retentionPeriodFromEnv) !== 0
            ? Number(retentionPeriodFromEnv)
            : 90;

    // Calculate the date-time by subtracting the retention period (in days) from the current date.
    const currentDate = new Date();
    currentDate.setDate(currentDate.getDate() - retentionPeriod);

    // Return the calculated date-time string in ISO 8601 format.
    return currentDate.toISOString();
};

class EmptyTrashBinTaskHandlerImpl implements TaskHandler.Interface<
    IEmptyTrashBinsInput,
    IEmptyTrashBinsOutput
> {
    constructor(
        private tenantScopes: TenantScopes.Interface,
        private listTenants: ListTenantsUseCase.Interface
    ) {}

    async run(
        params: TaskHandler.RunParams<IEmptyTrashBinsInput, IEmptyTrashBinsOutput>
    ): Promise<TaskDefinition.Result<IEmptyTrashBinsInput, IEmptyTrashBinsOutput>> {
        const { input, controller } = params;

        // Abort the task if needed.
        if (controller.runtime.isAborted()) {
            return controller.response.aborted();
        }

        // Fetch all tenants, excluding those already processed.
        const tenantsResult = await this.listTenants.execute();
        if (tenantsResult.isFail()) {
            return controller.response.error(tenantsResult.error);
        }
        const baseTenants = tenantsResult.value;
        const executedTenantIds = input.executedTenantIds || [];
        const tenants = baseTenants.filter(tenant => !executedTenantIds.includes(tenant.id));

        let shouldTaskContinue = false;

        // Iterate over each tenant, in its scope: its models and entries are in its storage. The
        // timeout is checked before entering a scope, so no scope is built once time is up.
        for (const tenant of tenants) {
            if (controller.runtime.isCloseToTimeout()) {
                shouldTaskContinue = true;
                break;
            }

            await this.tenantScopes.withTenant(tenant, async scope => {
                const listModels = scope.resolve(ListModelsUseCase);
                const listDeletedEntries = scope.resolve(ListDeletedEntriesUseCase);
                const deleteEntry = scope.resolve(DeleteEntryUseCase);

                // List all non-private models.
                const modelsResult = await listModels.execute({ includePrivate: false });
                if (modelsResult.isFail()) {
                    await controller.logger.error({
                        message: `Failed to list models for tenant "${tenant.id}".`,
                        error: modelsResult.error
                    });
                    return;
                }
                const models = modelsResult.value;

                // Process each model to delete trashed entries.
                for (const model of models) {
                    // Query parameters for fetching deleted entries older than a minute ago.
                    const listEntriesParams = {
                        where: {
                            deletedOn_lt: calculateDateTimeString()
                        },
                        limit: 50
                    };

                    // Continue deleting entries while there are entries left to delete.
                    while (true) {
                        const listResult = await listDeletedEntries.execute(
                            model,
                            listEntriesParams
                        );
                        if (listResult.isFail()) {
                            await controller.logger.error({
                                message: `Failed to list deleted entries of model "${model.modelId}".`,
                                error: listResult.error
                            });
                            break;
                        }
                        const { entries, meta } = listResult.value;

                        if (meta.totalCount === 0) {
                            break;
                        }

                        if (controller.runtime.isCloseToTimeout()) {
                            shouldTaskContinue = true;
                            break;
                        }
                        for (const entry of entries) {
                            if (controller.runtime.isCloseToTimeout()) {
                                shouldTaskContinue = true;
                                break;
                            }
                            // Delete each entry individually.
                            await deleteEntry.execute(model, entry.id, { permanently: true });
                        }
                    }
                }

                // If the task isn't continuing, add the tenant to the executed list.
                if (!shouldTaskContinue) {
                    executedTenantIds.push(tenant.id);
                }
            });

            if (shouldTaskContinue) {
                break;
            }
        }

        // Continue the task or mark it as done based on the `shouldContinue` flag.
        return shouldTaskContinue
            ? controller.response.continue({ ...input, executedTenantIds })
            : controller.response.done(
                  "Task done: emptied the trash bin for all registered models."
              );
    }
}

const EmptyTrashBinTaskHandler = TaskHandler.createImplementation({
    implementation: EmptyTrashBinTaskHandlerImpl,
    dependencies: [TenantScopes, ListTenantsUseCase]
});

class EmptyTrashBinTask implements TaskDefinition.Interface {
    public readonly isPrivate = true;
    public readonly id = "hcmsEntriesEmptyTrashBins";
    public readonly title = "Headless CMS - Empty all trash bins";
    public readonly description =
        "Delete all entries in the trash bin for each model in the system.";
    public readonly maxIterations = 120;
    public readonly databaseLogs = false;

    public readonly selfCleanup = ["onSuccess" as const, "onAbort" as const];

    handler = EmptyTrashBinTaskHandler;
}

export const EmptyTrashBinTaskDefinition = TaskDefinition.createImplementation({
    implementation: EmptyTrashBinTask,
    dependencies: []
});
