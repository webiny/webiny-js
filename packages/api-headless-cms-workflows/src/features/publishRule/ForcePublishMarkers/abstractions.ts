import { createAbstraction } from "@webiny/feature/api";

/** A revision the publish rule let through only because its user may force publish it. */
export interface ForcePublishMarker {
    /** Review namespace id, e.g. "cms.article" or "wb.page". */
    namespace: string;
    revisionId: string;
}

export interface IForcePublishMarkers {
    /**
     * Runs the callback inside a marker scope, so markers written by the publish rule (a
     * before-publish handler) reach the after-publish handlers of the same publish. An open
     * scope is reused, so nested publish calls share it.
     */
    run<T>(fn: () => Promise<T>): Promise<T>;
    /** Whether a scope is open on this call chain. */
    isOpen(): boolean;
    /** Records a forced publish in the open scope; outside a scope it does nothing. */
    mark(marker: ForcePublishMarker): void;
    /** Whether the open scope holds the marker; `false` outside a scope. */
    has(marker: ForcePublishMarker): boolean;
}

/**
 * Forced-publish markers of the current publish call chain (force publish spec, section 3). The
 * publish decorators open the scope around the whole use case; `ApprovedReviewPublishRule` writes a
 * marker only when the override let the publish through, and the after-publish handlers read it. The
 * create-as-published handlers open their own scope; the marker they write is not read.
 */
export const ForcePublishMarkers = createAbstraction<IForcePublishMarkers>(
    "CmsWorkflows/ForcePublishMarkers"
);

export namespace ForcePublishMarkers {
    export type Interface = IForcePublishMarkers;
    export type Marker = ForcePublishMarker;
}
