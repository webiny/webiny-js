import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";

export interface ForcePublishTargetsRendererProps {
    // The targets of the row: opaque names in the app, or `["*"]` for every target.
    value: string[];
    onChange(value: string[]): void;
}

/*
 * One app's registration for the force publish permission. Every app registers its own class under
 * this one token, so all coexist. The shared package knows an app only through this: the id and
 * label it lists and the component that edits the targets.
 */
export interface IForcePublishApp {
    // The opaque app id stored in a scope, e.g. `cms` or `wb`.
    id: string;
    label: string;
    TargetsRenderer: React.ComponentType<ForcePublishTargetsRendererProps>;
}

export const ForcePublishApp = createAbstraction<IForcePublishApp>("Workflows/ForcePublishApp");

export namespace ForcePublishApp {
    export type Interface = IForcePublishApp;
    export type RendererProps = ForcePublishTargetsRendererProps;
}
