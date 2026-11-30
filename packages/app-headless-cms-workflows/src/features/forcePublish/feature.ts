import { createFeature } from "@webiny/feature/admin";
import { ModelsCache } from "@webiny/app-headless-cms/features/model/abstractions.js";
import { ListWorkflowModelsUseCase } from "@webiny/app-workflows/editor/useCases/listWorkflowModels/abstractions.js";
import { CmsForcePublishApp } from "./CmsForcePublishApp.js";
import { CmsForcePublishTargetsPresenter } from "./CmsForcePublishTargetsPresenter.js";

/*
 * Registers the CMS under the shared `ForcePublishApp` token (the Force publish settings list it
 * next to every other app). Resolves a new presenter for the model picker per mounted renderer.
 */
export const CmsForcePublishFeature = createFeature({
    name: "CmsWorkflows/ForcePublish",
    register(container) {
        container.register(CmsForcePublishApp).inSingletonScope();
    },
    resolve(container) {
        return {
            presenter: new CmsForcePublishTargetsPresenter(
                container.resolve(ListWorkflowModelsUseCase),
                container.resolve(ModelsCache)
            )
        };
    }
});
