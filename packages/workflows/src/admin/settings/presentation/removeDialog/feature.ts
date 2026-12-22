import { createFeature } from "@webiny/feature/admin";
import { RemoveExclusionDialogPresenter as Abstraction } from "./abstractions.js";
import { RemoveExclusionDialogPresenter } from "./RemoveExclusionDialogPresenter.js";

export const RemoveExclusionDialogPresenterFeature = createFeature({
    name: "Workflows/RemoveExclusionDialogPresenter",
    register(container) {
        container.register(RemoveExclusionDialogPresenter);
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
