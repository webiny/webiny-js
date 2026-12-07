import { createFeature } from "@webiny/feature/admin";
import { WbPageListFormPresenter as Abstraction } from "./abstractions.js";
import { WbPageListFormPresenter } from "./WbPageListFormPresenter.js";

/** Transient: every form resolves its own presenter (Decision 18). */
export const WbPageListFormPresenterFeature = createFeature({
    name: "NavigationMenusWb/WbPageListFormPresenter",
    register(container) {
        container.register(WbPageListFormPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(Abstraction) };
    }
});
