import { createFeature } from "@webiny/feature/api";
import { RemoveTenantFromConnectionsUseCase } from "./RemoveTenantFromConnectionsUseCase.js";
import { TenantAfterDeleteConnectionsHandler } from "./TenantAfterDeleteConnectionsHandler.js";
import { TenantAfterDisableConnectionsHandler } from "./TenantAfterDisableConnectionsHandler.js";
import { UserAfterDeleteConnectionsHandler } from "./UserAfterDeleteConnectionsHandler.js";

/**
 * Connections follow what they rely on: deleting a user, or disabling or deleting a tenant, takes
 * that tenant off the connections that cover it.
 */
export const AutomaticRevocationFeature = createFeature({
    name: "OAuth/AutomaticRevocation",
    register(container) {
        container.register(RemoveTenantFromConnectionsUseCase);
        container.register(UserAfterDeleteConnectionsHandler);
        container.register(TenantAfterDisableConnectionsHandler);
        container.register(TenantAfterDeleteConnectionsHandler);
    }
});
