import React from "react";
import { Text } from "@webiny/admin-ui";
import { ForcePublishApp as AppAbstraction } from "@webiny/workflows/admin/settings/apps/abstractions.js";

/*
 * The Website Builder has no targets to pick: pages are its only target, so `["*"]` already means
 * pages. The renderer only says so and never writes the value.
 */
const WbForcePublishTargets = () => {
    return <Text size={"sm"}>{"All pages."}</Text>;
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
