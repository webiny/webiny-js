import { createFeature } from "@webiny/feature/admin";
import { ReviewListPresenter as Abstraction } from "./abstractions.js";
import { ReviewListPresenter } from "./ReviewListPresenter.js";

export const ReviewListPresenterFeature = createFeature({
    name: "Workflows/ReviewListPresenter",
    register(container) {
        container.register(ReviewListPresenter);
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
