import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";

export interface ForcePublishTargetsRendererProps {
    value: string[];
    onChange(value: string[]): void;
}

export interface IForcePublishApp {
    id: string;
    label: string;
    TargetsRenderer: React.ComponentType<ForcePublishTargetsRendererProps>;
}

export const ForcePublishApp = createAbstraction<IForcePublishApp>("Workflows/ForcePublishApp");

export namespace ForcePublishApp {
    export type Interface = IForcePublishApp;
    export type RendererProps = ForcePublishTargetsRendererProps;
}
