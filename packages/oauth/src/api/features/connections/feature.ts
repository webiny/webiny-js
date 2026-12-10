import { createFeature } from "@webiny/feature/api";
import { ConnectionsRepository } from "./ConnectionsRepository.js";
import { ListConnectionEndpointsUseCase } from "./ListConnectionEndpointsUseCase.js";
import { ListMyConnectionsUseCase } from "./ListMyConnectionsUseCase.js";
import { ListTenantConnectionsUseCase } from "./ListTenantConnectionsUseCase.js";
import { RevokeMyConnectionUseCase } from "./RevokeMyConnectionUseCase.js";
import { RevokeTenantConnectionUseCase } from "./RevokeTenantConnectionUseCase.js";

/**
 * Admin's Connected apps: a user's own connections, and a tenant's for whoever may manage them
 * there, with the addresses apps connect to.
 */
export const ConnectionsFeature = createFeature({
    name: "OAuth/Connections",
    register(container) {
        container.register(ConnectionsRepository);
        container.register(ListMyConnectionsUseCase);
        container.register(RevokeMyConnectionUseCase);
        container.register(ListTenantConnectionsUseCase);
        container.register(RevokeTenantConnectionUseCase);
        container.register(ListConnectionEndpointsUseCase);
    }
});
