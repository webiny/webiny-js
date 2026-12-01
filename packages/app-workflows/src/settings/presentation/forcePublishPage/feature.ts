import { createFeature } from "@webiny/feature/admin";
import { ForcePublishPagePresenter as Abstraction } from "./abstractions.js";
import { ForcePublishPagePresenter } from "./ForcePublishPagePresenter.js";

// Transient: every `useFeature` resolve is a new presenter, so views never share state.
export const ForcePublishPagePresenterFeature = createFeature({
    name: "Workflows/ForcePublishPagePresenter",
    register(container) {
        container.register(ForcePublishPagePresenter);
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
