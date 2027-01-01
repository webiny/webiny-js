import { createFeature } from "@webiny/feature/api";
import { ScopeStorage } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { RootScopeConnectionRegistry } from "~/features/ConnectionRegistry/RootScopeConnectionRegistry.js";
import { ListConnectionsUseCase } from "~/features/ListConnections/ListConnectionsUseCase.js";
import { SendToConnectionsUseCase } from "~/features/SendToConnections/SendToConnectionsUseCase.js";
import { SendToIdentityUseCase } from "~/features/SendToIdentity/SendToIdentityUseCase.js";
import { SendToTenantUseCase } from "~/features/SendToTenant/SendToTenantUseCase.js";
import { DisconnectUseCase } from "~/features/Disconnect/DisconnectUseCase.js";
import { NullWebsocketsTransport } from "~/transport/NullWebsocketsTransport.js";
import { DefaultWebsocketsResponse } from "~/response/WebsocketsResponse.js";
import { registerWebsocketsRoutes } from "~/runner/routes/index.js";
import { WebsocketsGraphQLFactory } from "~/graphql/WebsocketsGraphQLFactory.js";

export const WebsocketsFeature = createFeature({
    name: "Websockets",
    register(container) {
        // The default storage registers the registry itself, before any feature.
        if (!ScopeStorage.of(container).isDefault()) {
            container.register(RootScopeConnectionRegistry).inSingletonScope();
        }
        container.register(NullWebsocketsTransport);
        container.register(DefaultWebsocketsResponse);
        container.register(ListConnectionsUseCase);
        container.register(SendToConnectionsUseCase);
        container.register(SendToIdentityUseCase);
        container.register(SendToTenantUseCase);
        container.register(DisconnectUseCase);
        registerWebsocketsRoutes(container);
        container.register(WebsocketsGraphQLFactory);
    }
});
