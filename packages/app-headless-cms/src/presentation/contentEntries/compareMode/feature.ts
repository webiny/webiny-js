import { createFeature } from "@webiny/feature/admin";
import { CompareModePresenter as Abstraction } from "./abstractions.js";
import { CompareModePresenter } from "./CompareModePresenter.js";

export const CompareModeFeature = createFeature({
    name: "CmsContentEntries/CompareMode",
    register(container) {
        container.register(CompareModePresenter).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
