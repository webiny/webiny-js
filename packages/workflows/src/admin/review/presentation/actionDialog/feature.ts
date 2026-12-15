import { createFeature } from "@webiny/feature/admin";
import { ReviewActionDialogPresenter as Abstraction } from "./abstractions.js";
import { ReviewActionDialogPresenter } from "./ReviewActionDialogPresenter.js";

export const ReviewActionDialogPresenterFeature = createFeature({
    name: "Workflows/ReviewActionDialogPresenter",
    register(container) {
        container.register(ReviewActionDialogPresenter);
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
