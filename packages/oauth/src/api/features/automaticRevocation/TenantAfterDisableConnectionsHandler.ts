import { TenantAfterUpdateEventHandler } from "@webiny/api-core/exports/api/tenancy.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { RemoveTenantFromConnectionsUseCase } from "./abstractions.js";

/**
 * Disabling a tenant (an update to `status: "disabled"`) takes it off every connection that covers
 * it. Enabling it again doesn't give it back: the user approves the app there again.
 */
class TenantAfterDisableConnectionsHandlerImpl implements TenantAfterUpdateEventHandler.Interface {
    constructor(
        private removeTenant: RemoveTenantFromConnectionsUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    async handle(event: TenantAfterUpdateEventHandler.Event): Promise<void> {
        const { tenant } = event.payload;
        if (tenant.status !== "disabled") {
            return;
        }

        const removed = await this.removeTenant.execute({ tenantId: tenant.id }, "tenantDisabled");
        // A disabled tenant already refuses every token: connections stop working there anyway.
        if (removed.isFail()) {
            this.logger.error(
                { error: removed.error, tenant: tenant.id },
                "Could not remove a disabled tenant from OAuth connections."
            );
        }
    }
}

export const TenantAfterDisableConnectionsHandler =
    TenantAfterUpdateEventHandler.createImplementation({
        implementation: TenantAfterDisableConnectionsHandlerImpl,
        dependencies: [RemoveTenantFromConnectionsUseCase, Logger]
    });
