import { createFeature } from "@webiny/feature/admin";
import { EditorOptionsPresenter as Abstraction } from "./abstractions.js";
import { EditorOptionsPresenter } from "./EditorOptionsPresenter.js";

export const EditorOptionsPresenterFeature = createFeature({
    name: "Workflows/EditorOptionsPresenter",
    register(container) {
        // A singleton, so the editor and the step form share one set of lists; the editor's `dispose` resets it.
        container.register(EditorOptionsPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
