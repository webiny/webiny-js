import { createAbstraction } from "@webiny/feature/admin";
import type { EditorHost } from "../EditorHost.js";

/** One revision of the drawer (Decision 11); the view formats `savedOn` with `TimeAgo`. */
export interface RevisionRow {
    id: string;
    version: number;
    status: string;
    /** The display name as is: a sync-written revision carries the triggering user. */
    savedBy: string | null;
    /** Written by a sync: the view shows "Sync" instead of the name. */
    bySync: boolean;
    /** "Synced from <source language label>" for a sync-written revision; null otherwise. */
    syncedFrom: string | null;
    savedOn: string;
    isLatest: boolean;
    /** The published revision: the drawer tags it "Live". */
    isLive: boolean;
    /** The revision the editor shows: the viewed one in a revision view, else the latest. */
    isCurrent: boolean;
    /** Not the live revision: the drawer tags it "Draft". */
    isDraft: boolean;
    publishVisible: boolean;
    publishDisabledReason: string | null;
    unpublishVisible: boolean;
    unpublishDisabledReason: string | null;
    deleteDisabledReason: string | null;
}

export interface RevisionsVm {
    open: boolean;
    loading: boolean;
    rows: RevisionRow[];
    error: string | null;
}

export interface IRevisionsPresenter {
    vm: RevisionsVm;
    /** Called by the editor presenter's constructor (Decision 22). */
    attach(host: EditorHost): void;
    /** Opens the drawer and reads the revisions; never rejects. */
    show(): Promise<void>;
    hide(): void;
    /** Reads the revisions again; a no-op when closed; never rejects. */
    reload(): Promise<void>;
    setError(message: string | null): void;
    /** Closes the drawer and clears the view model (called by the editor load). */
    reset(): void;
}

export const RevisionsPresenter = createAbstraction<IRevisionsPresenter>(
    "NavigationMenus/RevisionsPresenter"
);

export namespace RevisionsPresenter {
    export type Interface = IRevisionsPresenter;
    export type ViewModel = RevisionsVm;
}
