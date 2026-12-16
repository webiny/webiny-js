import { createFeature } from "@webiny/feature/admin";
import { WbPageFormPresenter as Abstraction } from "./abstractions.js";
import { WbPageFormPresenter } from "./WbPageFormPresenter.js";

/** Transient: every form resolves its own presenter. */
export const WbPageFormPresenterFeature = createFeature({
    name: "NavigationMenusWb/WbPageFormPresenter",
    register(container) {
        container.register(WbPageFormPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(Abstraction) };
    }
});
