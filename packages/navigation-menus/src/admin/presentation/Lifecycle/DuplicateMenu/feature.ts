import { createFeature } from "@webiny/feature/admin";
import { DuplicateMenuPresenter as PresenterAbstraction } from "./abstractions.js";
import { DuplicateMenuPresenter } from "./DuplicateMenuPresenter.js";

export const DuplicateMenuPresenterFeature = createFeature({
    name: "NavigationMenus/DuplicateMenuPresenter",
    register(container) {
        // Transient: the menu list and the editor each inject their own.
        container.register(DuplicateMenuPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(PresenterAbstraction) };
    }
});
