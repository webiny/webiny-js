import type { EventBridgeEvent } from "@webiny/aws-sdk/types/index.js";
import type { InputContext } from "@webiny/api-kernel-core";
import type { NextFunction } from "@webiny/api-kernel-core";
import { EventBridgeInputHandler } from "@webiny/api-kernel-aws/abstractions/handlers/EventBridgeInputHandler.js";
import type { EventBridgeResult } from "@webiny/api-kernel-aws/abstractions/handlers/EventBridgeInputHandler.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/abstractions.js";
import { DELETE_TEMPORARY_UPLOADS_TASK_ID } from "@webiny/api-file-manager/features/userUpload/DeleteTemporaryUploads/index.js";

// What the daily EventBridge rule in `project-aws` (`ApiGraphql`) sends.
export const DELETE_TEMPORARY_UPLOADS_DETAIL_TYPE = "WebinyDeleteTemporaryUploads";

/**
 * Starts the task that deletes old temporary uploads, as the root tenant. The task does the work;
 * this only triggers it. Any other EventBridge event goes on to the next handler.
 */
class DeleteTemporaryUploadsEventBridgeHandlerImpl implements EventBridgeInputHandler.Interface {
    public constructor(private readonly tenantScopes: TenantScopes.Interface) {}

    public async execute(
        inputCtx: InputContext<EventBridgeEvent<string, any>>,
        next: NextFunction
    ): Promise<EventBridgeResult> {
        if (inputCtx.input["detail-type"] !== DELETE_TEMPORARY_UPLOADS_DETAIL_TYPE) {
            return next();
        }

        const result = await this.tenantScopes.withRootTenant(async scope => {
            return await scope.resolve(TaskService).trigger({
                definition: DELETE_TEMPORARY_UPLOADS_TASK_ID
            });
        });
        if (result.isFail()) {
            return {
                success: false,
                message: result.error.message
            };
        }

        return { success: true };
    }
}

export const DeleteTemporaryUploadsEventBridgeHandler =
    EventBridgeInputHandler.createImplementation({
        implementation: DeleteTemporaryUploadsEventBridgeHandlerImpl,
        dependencies: [TenantScopes]
    });
