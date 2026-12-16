import { createFeature } from "@webiny/feature/admin";
import { ReviewerPickerPresenter as Abstraction } from "./abstractions.js";
import { ReviewerPickerFactory } from "./ReviewerPickerFactory.js";
import { ReviewerPickerPresenter } from "./ReviewerPickerPresenter.js";

export const ReviewerPickerPresenterFeature = createFeature({
    name: "Workflows/ReviewerPickerPresenter",
    register(container) {
        container.register(ReviewerPickerPresenter);
        container.registerFactory(ReviewerPickerFactory, () => {
            return { create: () => container.resolve(Abstraction) };
        });
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
