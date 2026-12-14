import { createFeature } from "@webiny/feature/admin";
import { PreviewPanesPresenter as Abstraction } from "./abstractions.js";
import { PreviewPanesPresenter } from "./PreviewPanesPresenter.js";

export const PreviewPanesFeature = createFeature({
    name: "CmsContentEntries/PreviewPanes",
    register(container) {
        // One per admin: the open states are a preference of the user, not of one entry.
        container.register(PreviewPanesPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
