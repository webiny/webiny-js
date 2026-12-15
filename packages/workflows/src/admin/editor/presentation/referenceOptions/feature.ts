import { createFeature } from "@webiny/feature/admin";
import { ReferenceOptionsPresenter as Abstraction } from "./abstractions.js";
import { ReferenceOptionsPresenter } from "./ReferenceOptionsPresenter.js";

export const ReferenceOptionsPresenterFeature = createFeature({
    name: "Workflows/ReferenceOptionsPresenter",
    register(container) {
        // A singleton, so the editor and the step form share one set of lookups; the editor's `dispose` resets it.
        container.register(ReferenceOptionsPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
