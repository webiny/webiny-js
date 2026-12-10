import { createFeature } from "@webiny/feature/admin";
import { MenuListPresenter as PresenterAbstraction } from "./abstractions.js";
import { LanguageCopiesPresenterFeature } from "../LanguageCopies/feature.js";
import { DetachCopyPresenterFeature } from "../Lifecycle/DetachCopy/feature.js";
import { DuplicateMenuPresenterFeature } from "../Lifecycle/DuplicateMenu/feature.js";
import { MenuListPresenter } from "./MenuListPresenter.js";

export const MenuListPresenterFeature = createFeature({
    name: "NavigationMenus/MenuListPresenter",
    register(container) {
        // The list hosts the drawer's presenter (Decision 5).
        LanguageCopiesPresenterFeature.register(container);
        // So are the Detach and Duplicate dialogs' presenters (Decision 12).
        DetachCopyPresenterFeature.register(container);
        DuplicateMenuPresenterFeature.register(container);
        container.register(MenuListPresenter).inSingletonScope();
    },
    resolve(container) {
        return { presenter: container.resolve(PresenterAbstraction) };
    }
});
