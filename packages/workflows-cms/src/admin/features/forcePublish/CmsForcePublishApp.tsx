import { ForcePublishApp as AppAbstraction } from "@webiny/workflows/admin/settings/apps/abstractions.js";
import { CmsForcePublishTargets } from "./CmsForcePublishTargets.js";

/*
 * The Headless CMS registration of the force publish permission: the targets are model ids, or
 * `["*"]` for every model.
 */
class CmsForcePublishAppImpl implements AppAbstraction.Interface {
    public readonly id = "cms";
    public readonly label = "CMS";
    public readonly TargetsRenderer = CmsForcePublishTargets;
}

export const CmsForcePublishApp = AppAbstraction.createImplementation({
    implementation: CmsForcePublishAppImpl,
    dependencies: []
});
