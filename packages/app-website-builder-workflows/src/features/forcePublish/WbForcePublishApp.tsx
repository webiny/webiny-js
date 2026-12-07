import { useEffect } from "react";
import { ForcePublishApp as AppAbstraction } from "@webiny/app-workflows/settings/apps/abstractions.js";

// Pages are the only target of the Website Builder.
const PAGE_TARGET = "page";
const PAGES_LABEL = "Pages";

const isPageTarget = (value: string[]): boolean => {
    return value.length === 1 && value[0] === PAGE_TARGET;
};

/*
 * The Website Builder has no targets to pick: choosing it writes `["page"]`. The renderer shows
 * nothing and sets that value as soon as the dialog holds anything else.
 */
const WbForcePublishTargets = ({ value, onChange }: AppAbstraction.RendererProps) => {
    useEffect(() => {
        if (!isPageTarget(value)) {
            onChange([PAGE_TARGET]);
        }
    }, [value, onChange]);

    return null;
};

class WbForcePublishAppImpl implements AppAbstraction.Interface {
    public readonly id = "wb";
    public readonly label = "Website Builder";
    public readonly TargetsRenderer = WbForcePublishTargets;

    describeTargets(): string {
        return PAGES_LABEL;
    }
}

export const WbForcePublishApp = AppAbstraction.createImplementation({
    implementation: WbForcePublishAppImpl,
    dependencies: []
});
