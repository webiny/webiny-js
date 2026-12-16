import { createFeature } from "@webiny/feature/admin";
import { DeleteMenuPresenter as PresenterAbstraction } from "./abstractions.js";
import { DeleteMenuPresenter } from "./DeleteMenuPresenter.js";

export const DeleteMenuPresenterFeature = createFeature({
    name: "NavigationMenus/DeleteMenuPresenter",
    register(container) {
        // Transient: the menu list and the editor each inject their own.
        container.register(DeleteMenuPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(PresenterAbstraction) };
    }
});
