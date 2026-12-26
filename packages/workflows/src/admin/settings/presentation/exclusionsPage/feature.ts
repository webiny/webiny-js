import { createFeature } from "@webiny/feature/admin";
import { ExclusionsPagePresenter as Abstraction } from "./abstractions.js";
import { ExclusionsPagePresenter } from "./ExclusionsPagePresenter.js";

export const ExclusionsPagePresenterFeature = createFeature({
    name: "Workflows/ExclusionsPagePresenter",
    register(container) {
        container.register(ExclusionsPagePresenter);
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
