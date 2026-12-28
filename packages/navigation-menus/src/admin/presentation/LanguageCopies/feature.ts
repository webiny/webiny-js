import { createFeature } from "@webiny/feature/admin";
import { LanguageCopiesPresenter as PresenterAbstraction } from "./abstractions.js";
import { LanguageCopiesPresenter } from "./LanguageCopiesPresenter.js";
import { DetachCopyPresenterFeature } from "~/admin/presentation/Lifecycle/DetachCopy/feature.js";

export const LanguageCopiesPresenterFeature = createFeature({
    name: "NavigationMenus/LanguageCopiesPresenter",
    register(container) {
        // Transient: the menu list and the editor each inject their own.
        container.register(LanguageCopiesPresenter);
        DetachCopyPresenterFeature.register(container);
    },
    resolve(container) {
        return { presenter: container.resolve(PresenterAbstraction) };
    }
});
