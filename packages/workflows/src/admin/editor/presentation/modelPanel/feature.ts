import { createFeature } from "@webiny/feature/admin";
import { ModelPanelPresenter as Abstraction } from "./abstractions.js";
import { ModelPanelPresenter } from "./ModelPanelPresenter.js";

export const ModelPanelPresenterFeature = createFeature({
    name: "Workflows/ModelPanelPresenter",
    register(container) {
        // A singleton, so the editor and the panel share one list; the editor's `dispose` resets it.
        container.register(ModelPanelPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
