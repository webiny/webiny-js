import { createFeature } from "@webiny/feature/admin";
import { NewMenuPresenter as PresenterAbstraction } from "./abstractions.js";
import { NewMenuPresenter } from "./NewMenuPresenter.js";

export const NewMenuPresenterFeature = createFeature({
    name: "NavigationMenus/NewMenuPresenter",
    register(container) {
        container.register(NewMenuPresenter).inSingletonScope();
    },
    resolve(container) {
        return { presenter: container.resolve(PresenterAbstraction) };
    }
});
