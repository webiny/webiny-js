import { createFeature } from "@webiny/feature/admin";
import { ReviewDetailsPresenter as Abstraction } from "./abstractions.js";
import { ReviewDetailsPresenter } from "./ReviewDetailsPresenter.js";

export const ReviewDetailsPresenterFeature = createFeature({
    name: "Workflows/ReviewDetailsPresenter",
    register(container) {
        container.register(ReviewDetailsPresenter);
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
