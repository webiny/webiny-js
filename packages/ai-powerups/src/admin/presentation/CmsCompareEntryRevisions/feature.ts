import { createFeature } from "@webiny/feature/admin";
import { CmsCompareEntryRevisionsPresenter as Abstraction } from "./abstractions.js";
import { CmsCompareEntryRevisionsPresenterImplementation } from "./CmsCompareEntryRevisionsPresenter.js";

export const CmsCompareEntryRevisionsPresentationFeature = createFeature({
    name: "AiPowerUps/CmsCompareEntryRevisionsPresenter",
    register(container) {
        // One per container, not a singleton, so each entry editor has its own dialog state. The
        // compare toolbar's button and the dialog still share it.
        container.register(CmsCompareEntryRevisionsPresenterImplementation).inContainerScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
