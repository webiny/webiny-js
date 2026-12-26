import { createFeature } from "@webiny/feature/admin";
import { TargetReviewPresenter as Abstraction } from "./abstractions.js";
import { TargetReviewPresenter } from "./TargetReviewPresenter.js";

export const TargetReviewPresenterFeature = createFeature({
    name: "Workflows/TargetReviewPresenter",
    register(container) {
        container.register(TargetReviewPresenter);
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
