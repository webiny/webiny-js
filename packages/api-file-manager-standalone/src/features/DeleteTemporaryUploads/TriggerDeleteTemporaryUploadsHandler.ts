import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/abstractions.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { DELETE_TEMPORARY_UPLOADS_TASK_ID } from "@webiny/api-file-manager/features/userUpload/DeleteTemporaryUploads/index.js";
import { DeleteTemporaryUploadsInputHandler } from "./DeleteTemporaryUploadsInputHandler.js";

/**
 * Starts the task that deletes old temporary uploads, as the root tenant. The task does the work;
 * this only triggers it. Mirrors `DeleteTemporaryUploadsEventBridgeHandler` on AWS.
 */
class TriggerDeleteTemporaryUploadsHandlerImpl
    implements DeleteTemporaryUploadsInputHandler.Interface
{
    public constructor(
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async execute(): Promise<void> {
        await this.tenantScopes.withRootTenant(async scope => {
            const result = await scope.resolve(TaskService).trigger({
                definition: DELETE_TEMPORARY_UPLOADS_TASK_ID
            });
            if (result.isFail()) {
                this.logger.error(
                    { error: result.error },
                    "Could not start deleting the temporary uploads."
                );
            }
        });
    }
}

export const TriggerDeleteTemporaryUploadsHandler =
    DeleteTemporaryUploadsInputHandler.createImplementation({
        implementation: TriggerDeleteTemporaryUploadsHandlerImpl,
        dependencies: [TenantScopes, Logger]
    });
