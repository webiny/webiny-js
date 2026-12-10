import {
    TaskDefinition,
    TaskHandler
} from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { ListTenantsUseCase } from "@webiny/api-core/features/tenancy/ListTenants/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/index.js";

export const DELETE_TEMPORARY_UPLOADS_TASK_ID = "fileManagerDeleteTemporaryUploads";

// Today and yesterday (UTC) are kept, so a temporary file lives for at least 24 hours.
const KEPT_DAYS = 2;

/*
 * How many days before the kept ones each run deletes. A run that is missed is made up by the
 * next one, as long as fewer than this many days pass between them.
 */
const DELETED_DAYS = 30;

const MS_IN_DAY = 24 * 60 * 60 * 1000;

export interface DeleteTemporaryUploadsInput {
    // Tenants already done, when the task runs out of time and continues in a new iteration.
    executedTenantIds?: string[];
}

class DeleteTemporaryUploadsTaskHandlerImpl implements TaskHandler.Interface<DeleteTemporaryUploadsInput> {
    constructor(
        private tenantScopes: TenantScopes.Interface,
        private listTenants: ListTenantsUseCase.Interface
    ) {}

    async run({
        input,
        controller
    }: TaskHandler.RunParams<DeleteTemporaryUploadsInput>): Promise<
        TaskDefinition.Result<DeleteTemporaryUploadsInput>
    > {
        if (controller.runtime.isAborted()) {
            return controller.response.aborted();
        }

        const tenantsResult = await this.listTenants.execute();
        if (tenantsResult.isFail()) {
            return controller.response.error(tenantsResult.error);
        }

        const executedTenantIds = input.executedTenantIds ?? [];
        const tenants = tenantsResult.value.filter(
            tenant => !executedTenantIds.includes(tenant.id)
        );
        const prefixes = this.getDeletedDayPrefixes(new Date());

        for (const tenant of tenants) {
            // Checked before a tenant, not during one: deleting a folder twice is harmless.
            if (controller.runtime.isCloseToTimeout()) {
                return controller.response.continue({ ...input, executedTenantIds });
            }

            // oxlint-disable-next-line no-await-in-loop -- one tenant at a time.
            await this.tenantScopes.withTenant(tenant, async scope => {
                const storage = scope.resolve(FileContentsStorage);
                for (const prefix of prefixes) {
                    // oxlint-disable-next-line no-await-in-loop -- one folder at a time.
                    const result = await storage.deletePrefix(prefix);
                    if (result.isFail()) {
                        // oxlint-disable-next-line no-await-in-loop -- logged where it fails.
                        await controller.logger.error({
                            message: `Could not delete "${prefix}" of tenant "${tenant.id}".`,
                            error: result.error
                        });
                    }
                }
            });
            executedTenantIds.push(tenant.id);
        }

        return controller.response.done("Deleted the temporary uploads of past days.");
    }

    private getDeletedDayPrefixes(now: Date): string[] {
        const prefixes: string[] = [];
        for (let daysAgo = KEPT_DAYS; daysAgo < KEPT_DAYS + DELETED_DAYS; daysAgo++) {
            const day = new Date(now.getTime() - daysAgo * MS_IN_DAY);
            prefixes.push(UserUploadFolder.temporaryDayPrefix(day));
        }
        return prefixes;
    }
}

const DeleteTemporaryUploadsTaskHandler = TaskHandler.createImplementation({
    implementation: DeleteTemporaryUploadsTaskHandlerImpl,
    dependencies: [TenantScopes, ListTenantsUseCase]
});

/**
 * Deletes the files users uploaded as temporary (`tmp/<yyyy-mm-dd>/...`) on days before yesterday,
 * in every tenant. Each host starts it once a day: an EventBridge rule on AWS, a timer on the
 * standalone server.
 */
class DeleteTemporaryUploadsTask implements TaskDefinition.Interface {
    public readonly id = DELETE_TEMPORARY_UPLOADS_TASK_ID;
    public readonly title = "File Manager - Delete temporary uploads";
    public readonly description = "Deletes the temporary files users uploaded before yesterday.";
    public readonly maxIterations = 50;
    public readonly isPrivate = true;
    public readonly databaseLogs = false;
    public readonly selfCleanup = ["onSuccess" as const, "onAbort" as const];

    handler = DeleteTemporaryUploadsTaskHandler;
}

export const DeleteTemporaryUploadsTaskDefinition = TaskDefinition.createImplementation({
    implementation: DeleteTemporaryUploadsTask,
    dependencies: []
});
