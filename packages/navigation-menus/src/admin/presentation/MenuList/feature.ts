import { createFeature } from "@webiny/feature/admin";
import { MenuListPresenter as PresenterAbstraction } from "./abstractions.js";
import { LanguageCopiesPresenterFeature } from "~/admin/presentation/LanguageCopies/feature.js";
import { DetachCopyPresenterFeature } from "~/admin/presentation/Lifecycle/DetachCopy/feature.js";
import { DuplicateMenuPresenterFeature } from "~/admin/presentation/Lifecycle/DuplicateMenu/feature.js";
import { DeleteMenuPresenterFeature } from "~/admin/presentation/Lifecycle/DeleteMenu/feature.js";
import { MenuListPresenter } from "./MenuListPresenter.js";

export const MenuListPresenterFeature = createFeature({
    name: "NavigationMenus/MenuListPresenter",
    register(container) {
        LanguageCopiesPresenterFeature.register(container);
        DetachCopyPresenterFeature.register(container);
        DuplicateMenuPresenterFeature.register(container);
        DeleteMenuPresenterFeature.register(container);
        container.register(MenuListPresenter).inSingletonScope();
    },
    resolve(container) {
        return { presenter: container.resolve(PresenterAbstraction) };
    }
});
