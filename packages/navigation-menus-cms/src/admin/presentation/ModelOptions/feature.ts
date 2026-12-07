import { createFeature } from "@webiny/feature/admin";
import { ModelOptionsPresenter as Abstraction } from "./abstractions.js";
import { ModelOptionsPresenter } from "./ModelOptionsPresenter.js";

/** Transient: every model select resolves its own presenter (Decision 18). */
export const ModelOptionsPresenterFeature = createFeature({
    name: "NavigationMenusCms/ModelOptionsPresenter",
    register(container) {
        container.register(ModelOptionsPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(Abstraction) };
    }
});
