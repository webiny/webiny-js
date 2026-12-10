import { createFeature } from "@webiny/feature/admin";
import { ConnectedAppsPresenter as Abstraction } from "./abstractions.js";
import { ConnectedAppsPresenter } from "./ConnectedAppsPresenter.js";

// Needs `ConnectionsFeature`.
export const ConnectedAppsPresenterFeature = createFeature({
    name: "OAuth/ConnectedAppsPresenter",
    register(container) {
        // Singleton so the state survives re-renders of the page that reads it.
        container.register(ConnectedAppsPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
