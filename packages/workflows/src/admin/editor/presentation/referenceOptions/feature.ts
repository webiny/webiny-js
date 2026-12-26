import { createFeature } from "@webiny/feature/admin";
import { ReferenceOptionsPresenter as Abstraction } from "./abstractions.js";
import { ReferenceOptionsPresenter } from "./ReferenceOptionsPresenter.js";

export const ReferenceOptionsPresenterFeature = createFeature({
    name: "Workflows/ReferenceOptionsPresenter",
    register(container) {
        container.register(ReferenceOptionsPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
