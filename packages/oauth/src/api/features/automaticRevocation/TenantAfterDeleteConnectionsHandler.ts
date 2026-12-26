import { TenantAfterDeleteEventHandler } from "@webiny/api-core/exports/api/tenancy.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { RemoveTenantFromConnectionsUseCase } from "./abstractions.js";

/** Deleting a tenant takes it off every connection that covers it. */
class TenantAfterDeleteConnectionsHandlerImpl implements TenantAfterDeleteEventHandler.Interface {
    constructor(
        private removeTenant: RemoveTenantFromConnectionsUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    async handle(event: TenantAfterDeleteEventHandler.Event): Promise<void> {
        const { tenant } = event.payload;
        const removed = await this.removeTenant.execute({ tenantId: tenant.id }, "tenantDeleted");
        // A deleted tenant already refuses every token: connections stop working there anyway.
        if (removed.isFail()) {
            this.logger.error(
                { error: removed.error, tenant: tenant.id },
                "Could not remove a deleted tenant from OAuth connections."
            );
        }
    }
}

export const TenantAfterDeleteConnectionsHandler =
    TenantAfterDeleteEventHandler.createImplementation({
        implementation: TenantAfterDeleteConnectionsHandlerImpl,
        dependencies: [RemoveTenantFromConnectionsUseCase, Logger]
    });
