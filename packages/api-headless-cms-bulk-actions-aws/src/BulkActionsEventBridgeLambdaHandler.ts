import type { EventBridgeEvent } from "@webiny/aws-sdk/types/index.js";
import { EventBridgeInputHandler } from "@webiny/api-kernel-aws/abstractions/handlers/EventBridgeInputHandler.js";
import { type EventBridgeResult } from "@webiny/api-kernel-aws/abstractions/handlers/EventBridgeInputHandler.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/abstractions.js";
import type { InputContext } from "@webiny/api-kernel-core";

const DETAIL_TYPE = "WebinyEmptyTrashBin";

class BulkActionsEventBridgeLambdaHandlerImpl implements EventBridgeInputHandler.Interface {
    public constructor(private readonly tenantScopes: TenantScopes.Interface) {}

    public async execute(
        inputCtx: InputContext<EventBridgeEvent<string, any>>
    ): Promise<EventBridgeResult> {
        if (inputCtx.input["detail-type"] !== DETAIL_TYPE) {
            return {
                success: true,
                message: "Not a bulk action event."
            };
        }

        const result = await this.tenantScopes.withRootTenant(async scope => {
            return await scope.resolve(TaskService).trigger({
                definition: "hcmsEntriesEmptyTrashBins"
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

export const BulkActionsEventBridgeLambdaHandler = EventBridgeInputHandler.createImplementation({
    implementation: BulkActionsEventBridgeLambdaHandlerImpl,
    dependencies: [TenantScopes]
});
