import { createFeature } from "@webiny/feature/admin";
import { CmsForcePublishTargetsPresenter as Abstraction } from "./abstractions.js";
import { CmsForcePublishTargetsPresenter } from "./CmsForcePublishTargetsPresenter.js";

export const CmsForcePublishTargetsPresenterFeature = createFeature({
    name: "CmsWorkflows/CmsForcePublishTargetsPresenter",
    register(container) {
        container.register(CmsForcePublishTargetsPresenter);
    },
    resolve(container) {
        return {
            presenter: container.resolve(Abstraction)
        };
    }
});
