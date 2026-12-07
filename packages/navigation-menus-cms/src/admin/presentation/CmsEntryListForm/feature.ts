import { createFeature } from "@webiny/feature/admin";
import { CmsEntryListFormPresenter as Abstraction } from "./abstractions.js";
import { CmsEntryListFormPresenter } from "./CmsEntryListFormPresenter.js";

/** Transient: every form resolves its own presenter (Decision 18). */
export const CmsEntryListFormPresenterFeature = createFeature({
    name: "NavigationMenusCms/CmsEntryListFormPresenter",
    register(container) {
        container.register(CmsEntryListFormPresenter);
    },
    resolve(container) {
        return { presenter: container.resolve(Abstraction) };
    }
});
