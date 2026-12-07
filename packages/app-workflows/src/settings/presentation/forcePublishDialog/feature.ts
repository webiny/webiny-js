import { createFeature } from "@webiny/feature/admin";
import { ForcePublishDialogPresenter as Abstraction } from "./abstractions.js";
import { ForcePublishDialogPresenter } from "./ForcePublishDialogPresenter.js";

// Transient: every dialog host gets its own presenter.
export const ForcePublishDialogPresenterFeature = createFeature({
    name: "Workflows/ForcePublishDialogPresenter",
    register(container) {
        container.register(ForcePublishDialogPresenter);
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
