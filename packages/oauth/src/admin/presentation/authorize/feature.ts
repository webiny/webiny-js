import { createFeature } from "@webiny/feature/admin";
import { AuthorizePresenter as Abstraction } from "./abstractions.js";
import { AuthorizePresenter } from "./AuthorizePresenter.js";

// Needs `AuthorizationRequestsFeature`.
export const AuthorizePresenterFeature = createFeature({
    name: "OAuth/AuthorizePresenter",
    register(container) {
        // Singleton so the state survives re-renders of the screen that reads it.
        container.register(AuthorizePresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
