import { createFeature } from "@webiny/feature/admin";
import { MenuListPresenter as PresenterAbstraction } from "./abstractions.js";
import { MenuListPresenter } from "./MenuListPresenter.js";

export const MenuListPresenterFeature = createFeature({
    name: "NavigationMenus/MenuListPresenter",
    register(container) {
        container.register(MenuListPresenter).inSingletonScope();
    },
    resolve(container) {
        return { presenter: container.resolve(PresenterAbstraction) };
    }
});
