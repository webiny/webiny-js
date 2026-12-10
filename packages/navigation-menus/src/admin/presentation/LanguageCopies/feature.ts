import { createFeature } from "@webiny/feature/admin";
import { LanguageCopiesPresenter as PresenterAbstraction } from "./abstractions.js";
import { LanguageCopiesPresenter } from "./LanguageCopiesPresenter.js";

export const LanguageCopiesPresenterFeature = createFeature({
    name: "NavigationMenus/LanguageCopiesPresenter",
    register(container) {
        // Transient: the menu list and the editor each inject their own (Decision 5).
        container.register(LanguageCopiesPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(PresenterAbstraction) };
    }
});
