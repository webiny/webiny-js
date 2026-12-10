import { createFeature } from "@webiny/feature/admin";
import { ContentEntryFormPresenter as Abstraction } from "./abstractions.js";
import { ContentEntryFormPresenter } from "./ContentEntryFormPresenter.js";
import { ContentEntryFormFactory } from "./ContentEntryFormFactory.js";

export const ContentEntryFormPresenterFeature = createFeature({
    name: "CmsContentEntries/FormPresenter",
    register(container) {
        container.register(ContentEntryFormFactory).inSingletonScope();
        container.register(ContentEntryFormPresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
