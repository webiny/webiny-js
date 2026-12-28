import { createFeature } from "@webiny/feature/admin";
import { ProjectStatusPresenter as Abstraction } from "./abstractions.js";
import { ProjectStatusPresenter } from "./ProjectStatusPresenter.js";

export const ProjectStatusPresenterFeature = createFeature({
    name: "Wcp/ProjectStatusPresenter",
    register(container) {
        // Singleton so the gate and the banner read the same state.
        container.register(ProjectStatusPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
