import { ModelsCache } from "@webiny/app-headless-cms/features/model/abstractions.js";
import { ForcePublishApp as AppAbstraction } from "@webiny/app-workflows/settings/apps/abstractions.js";
import { ALL_MODELS } from "./CmsForcePublishTargetsPresenter.js";
import { CmsForcePublishTargets } from "./CmsForcePublishTargets.js";

const ALL_MODELS_LABEL = "All models";

/*
 * The Headless CMS registration of the Force publish settings: the targets are model ids, or
 * `["*"]` for every model. A row shows the model names from the admin `ModelsCache`, and a model
 * the cache does not know by its id.
 */
class CmsForcePublishAppImpl implements AppAbstraction.Interface {
    public readonly id = "cms";
    public readonly label = "Headless CMS";
    public readonly TargetsRenderer = CmsForcePublishTargets;

    constructor(private modelsCache: ModelsCache.Interface) {}

    describeTargets(targets: string[]): string {
        if (targets.length === 1 && targets[0] === ALL_MODELS) {
            return ALL_MODELS_LABEL;
        }
        const names = targets.map(modelId => {
            const model = this.modelsCache.getItem(item => item.modelId === modelId);
            return model === undefined ? modelId : model.name;
        });
        return names.join(", ");
    }
}

export const CmsForcePublishApp = AppAbstraction.createImplementation({
    implementation: CmsForcePublishAppImpl,
    dependencies: [ModelsCache]
});
