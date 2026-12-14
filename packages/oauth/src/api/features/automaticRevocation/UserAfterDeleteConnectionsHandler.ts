import { UserAfterDeleteEventHandler } from "@webiny/api-core/exports/api/security/user.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { RemoveTenantFromConnectionsUseCase } from "./abstractions.js";

/**
 * A user record belongs to one tenant: deleting it takes that tenant off the user's connections, and
 * a connection that covered only that tenant ends. Their connections keep working in the tenants
 * where they still have a record.
 */
class UserAfterDeleteConnectionsHandlerImpl implements UserAfterDeleteEventHandler.Interface {
    constructor(
        private removeTenant: RemoveTenantFromConnectionsUseCase.Interface,
        private logger: Logger.Interface
    ) {}

    async handle(event: UserAfterDeleteEventHandler.Event): Promise<void> {
        const { user } = event.payload;
        const removed = await this.removeTenant.execute(
            { tenantId: user.tenant, identityId: user.id },
            "userDeleted"
        );
        // The user is already gone: their connections stop working there on the next request anyway.
        if (removed.isFail()) {
            this.logger.error(
                { error: removed.error, userId: user.id, tenant: user.tenant },
                "Could not remove a deleted user's tenant from their OAuth connections."
            );
        }
    }
}

export const UserAfterDeleteConnectionsHandler = UserAfterDeleteEventHandler.createImplementation({
    implementation: UserAfterDeleteConnectionsHandlerImpl,
    dependencies: [RemoveTenantFromConnectionsUseCase, Logger]
});
