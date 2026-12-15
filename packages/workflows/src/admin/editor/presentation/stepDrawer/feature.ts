import { createFeature } from "@webiny/feature/admin";
import { StepDrawerPresenter as Abstraction } from "./abstractions.js";
import { StepDrawerPresenter } from "./StepDrawerPresenter.js";

export const StepDrawerPresenterFeature = createFeature({
    name: "Workflows/Editor/StepDrawerPresenter",
    register(container) {
        container.register(StepDrawerPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
