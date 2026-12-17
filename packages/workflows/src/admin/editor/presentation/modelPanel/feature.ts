import { createFeature } from "@webiny/feature/admin";
import { ModelPanelPresenter as Abstraction } from "./abstractions.js";
import { ModelPanelPresenter } from "./ModelPanelPresenter.js";

export const ModelPanelPresenterFeature = createFeature({
    name: "Workflows/ModelPanelPresenter",
    register(container) {
        container.register(ModelPanelPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
