import { createFeature } from "@webiny/feature/admin";
import { SignInNoticePresenter as Abstraction } from "./abstractions.js";
import { SignInNoticePresenter } from "./SignInNoticePresenter.js";

// Needs `PendingConsentLinkFeature` and `AuthorizationRequestsFeature`.
export const SignInNoticePresenterFeature = createFeature({
    name: "OAuth/SignInNoticePresenter",
    register(container) {
        // Singleton so the notice survives the login screen's re-renders.
        container.register(SignInNoticePresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
