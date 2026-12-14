import { createFeature } from "@webiny/feature/admin";
import { CmsEntryFormPresenter as Abstraction } from "./abstractions.js";
import { CmsEntryFormPresenter } from "./CmsEntryFormPresenter.js";

/** Transient: every form resolves its own presenter. */
export const CmsEntryFormPresenterFeature = createFeature({
    name: "NavigationMenusCms/CmsEntryFormPresenter",
    register(container) {
        container.register(CmsEntryFormPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(Abstraction) };
    }
});
