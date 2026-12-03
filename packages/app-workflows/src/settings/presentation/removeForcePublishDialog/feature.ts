import { createFeature } from "@webiny/feature/admin";
import { RemoveForcePublishDialogPresenter as Abstraction } from "./abstractions.js";
import { RemoveForcePublishDialogPresenter } from "./RemoveForcePublishDialogPresenter.js";

// Transient: every dialog host gets its own presenter.
export const RemoveForcePublishDialogPresenterFeature = createFeature({
    name: "Workflows/RemoveForcePublishDialogPresenter",
    register(container) {
        container.register(RemoveForcePublishDialogPresenter);
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
