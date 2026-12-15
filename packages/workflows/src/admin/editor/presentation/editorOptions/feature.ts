import { createFeature } from "@webiny/feature/admin";
import { EditorOptionsPresenter as Abstraction } from "./abstractions.js";
import { EditorOptionsPresenter } from "./EditorOptionsPresenter.js";

export const EditorOptionsPresenterFeature = createFeature({
    name: "Workflows/EditorOptionsPresenter",
    register(container) {
        container.register(EditorOptionsPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
