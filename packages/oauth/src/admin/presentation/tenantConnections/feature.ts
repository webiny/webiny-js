import { createFeature } from "@webiny/feature/admin";
import { TenantConnectionsPresenter as Abstraction } from "./abstractions.js";
import { TenantConnectionsPresenter } from "./TenantConnectionsPresenter.js";

// Needs `ConnectionsFeature`.
export const TenantConnectionsPresenterFeature = createFeature({
    name: "OAuth/TenantConnectionsPresenter",
    register(container) {
        // Singleton so the state survives re-renders of the page that reads it.
        container.register(TenantConnectionsPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
