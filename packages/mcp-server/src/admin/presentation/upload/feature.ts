import { createFeature } from "@webiny/feature/admin";
import { UploadPagePresenter as Abstraction } from "./abstractions.js";
import { UploadPagePresenter } from "./UploadPagePresenter.js";

// Needs `FileUploadRequestsFeature` and `FileUploadFeature`.
export const UploadPagePresenterFeature = createFeature({
    name: "Mcp/UploadPagePresenter",
    register(container) {
        // Singleton so the state survives re-renders of the screen that reads it.
        container.register(UploadPagePresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
