import { createAbstraction } from "@webiny/feature/api";

export interface ForcePublishMarker {
    namespace: string;
    revisionId: string;
}

export interface IForcePublishMarkers {
    run<T>(fn: () => Promise<T>): Promise<T>;
    isOpen(): boolean;
    mark(marker: ForcePublishMarker): void;
    has(marker: ForcePublishMarker): boolean;
}

export const ForcePublishMarkers = createAbstraction<IForcePublishMarkers>(
    "Workflows/ForcePublishMarkers"
);

export namespace ForcePublishMarkers {
    export type Interface = IForcePublishMarkers;
    export type Marker = ForcePublishMarker;
}
