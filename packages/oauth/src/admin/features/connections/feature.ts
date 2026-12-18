import { createFeature } from "@webiny/feature/admin";
import { ConnectionsGraphQLGateway } from "./ConnectionsGraphQLGateway.js";
import { ListConnectionEndpointsUseCase } from "./ListConnectionEndpointsUseCase.js";
import { ListMyConnectionsUseCase } from "./ListMyConnectionsUseCase.js";
import { ListTenantConnectionsUseCase } from "./ListTenantConnectionsUseCase.js";
import { RevokeMyConnectionUseCase } from "./RevokeMyConnectionUseCase.js";
import { RevokeTenantConnectionUseCase } from "./RevokeTenantConnectionUseCase.js";

export const ConnectionsFeature = createFeature({
    name: "OAuth/Connections",
    register(container) {
        container.register(ListMyConnectionsUseCase);
        container.register(RevokeMyConnectionUseCase);
        container.register(ListTenantConnectionsUseCase);
        container.register(RevokeTenantConnectionUseCase);
        container.register(ListConnectionEndpointsUseCase);
        container.register(ConnectionsGraphQLGateway).inSingletonScope();
    }
});
