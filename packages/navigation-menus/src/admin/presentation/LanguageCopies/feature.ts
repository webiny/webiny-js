import { createFeature } from "@webiny/feature/admin";
import { LanguageCopiesPresenter as PresenterAbstraction } from "./abstractions.js";
import { LanguageCopiesPresenter } from "./LanguageCopiesPresenter.js";
import { DetachCopyPresenterFeature } from "../Lifecycle/DetachCopy/feature.js";

export const LanguageCopiesPresenterFeature = createFeature({
    name: "NavigationMenus/LanguageCopiesPresenter",
    register(container) {
        // Transient: the menu list and the editor each inject their own (Decision 5).
        container.register(LanguageCopiesPresenter);
        // The drawer's copy lines detach through their own dialog (A63).
        DetachCopyPresenterFeature.register(container);
    },
    resolve(container) {
        return { presenter: container.resolve(PresenterAbstraction) };
    }
});
