import { createFeature } from "@webiny/feature/admin";
import { DetachCopyPresenter as PresenterAbstraction } from "./abstractions.js";
import { DetachCopyPresenter } from "./DetachCopyPresenter.js";

export const DetachCopyPresenterFeature = createFeature({
    name: "NavigationMenus/DetachCopyPresenter",
    register(container) {
        // Transient: the menu list, the editor and the copies drawer each inject their own (A63).
        container.register(DetachCopyPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(PresenterAbstraction) };
    }
});
