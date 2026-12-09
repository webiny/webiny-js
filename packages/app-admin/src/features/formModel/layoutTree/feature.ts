import { createFeature } from "@webiny/feature/admin";
import { LayoutTreePresenter as Abstraction } from "./abstractions.js";
import { LayoutTreePresenter } from "./LayoutTreePresenter.js";

export const LayoutTreeFeature = createFeature({
    name: "FormModel/LayoutTree",
    register(container) {
        // Singleton so the search and the collapsed nodes survive re-renders of the views. Register
        // it in each editor's own container, so two editors never share one tree.
        container.register(LayoutTreePresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
