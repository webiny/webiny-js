import { ForcePublishApp as AppAbstraction } from "@webiny/app-workflows/settings/apps/abstractions.js";

/*
 * The Website Builder has no targets to pick: pages are its only target, so `["*"]` already means
 * pages. The renderer shows nothing and never writes the value.
 */
const WbForcePublishTargets = () => {
    return null;
};

class WbForcePublishAppImpl implements AppAbstraction.Interface {
    public readonly id = "wb";
    public readonly label = "Website Builder";
    public readonly TargetsRenderer = WbForcePublishTargets;
}

export const WbForcePublishApp = AppAbstraction.createImplementation({
    implementation: WbForcePublishAppImpl,
    dependencies: []
});
