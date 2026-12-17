import { ForcePublishApp as AppAbstraction } from "@webiny/workflows/admin/settings/apps/abstractions.js";
import { CmsForcePublishTargets } from "./CmsForcePublishTargets.js";

class CmsForcePublishAppImpl implements AppAbstraction.Interface {
    public readonly id = "cms";
    public readonly label = "CMS";
    public readonly TargetsRenderer = CmsForcePublishTargets;
}

export const CmsForcePublishApp = AppAbstraction.createImplementation({
    implementation: CmsForcePublishAppImpl,
    dependencies: []
});
