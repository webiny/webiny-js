import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";

export interface ForcePublishTargetsRendererProps {
    // The targets of the row: opaque names in the app, or `["*"]` for every target.
    value: string[];
    onChange(value: string[]): void;
}

/*
 * One app's registration for the Force publish settings. Every app registers its own class under
 * this one token, so all coexist and the page receives them all. The shared package knows an app
 * only through this: the id and label it lists, the component that edits the targets, and the text
 * a row shows for them.
 */
export interface IForcePublishApp {
    // The opaque app id stored in a row, e.g. `cms` or `wb`.
    id: string;
    label: string;
    TargetsRenderer: React.ComponentType<ForcePublishTargetsRendererProps>;
    describeTargets(targets: string[]): string;
}

export const ForcePublishApp = createAbstraction<IForcePublishApp>("Workflows/ForcePublishApp");

export namespace ForcePublishApp {
    export type Interface = IForcePublishApp;
    export type RendererProps = ForcePublishTargetsRendererProps;
}
