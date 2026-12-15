import { createAbstraction } from "@webiny/feature/admin";
import type { StatusTag } from "~/admin/presentation/statusTag.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";

/** What the drawer offers on a row: publish the latest, roll back to an older revision that was live. */
export type RevisionPublishAction = "publish" | "rollback";

/** One revision of the drawer; the view formats `savedOn` with `TimeAgo`. */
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
    /** "Live" for the published revision, "Unpublished" once it was live, else "Draft". */
    statusTag: StatusTag;
    /** The revision the editor shows: the viewed one in a revision view, else the latest. */
    isCurrent: boolean;
    publishAction: RevisionPublishAction | null;
    publishDisabledReason: string | null;
    unpublishVisible: boolean;
    unpublishDisabledReason: string | null;
    deleteDisabledReason: string | null;
}

/** The confirm of a revision delete, asked from a row's actions. */
export interface RevisionDeleteConfirm {
    revisionId: string;
    /** "Delete revision <version>?" */
    title: string;
}

export interface RevisionsVm {
    open: boolean;
    loading: boolean;
    rows: RevisionRow[];
    error: string | null;
    /** The open delete confirm; null when none is open. */
    deleteConfirm: RevisionDeleteConfirm | null;
}

export interface IRevisionsPresenter {
    vm: RevisionsVm;
    attach(host: EditorHost): void;
    /** Opens the drawer and reads the revisions; never rejects. */
    show(): Promise<void>;
    hide(): void;
    /** Reads the revisions again; a no-op when closed; never rejects. */
    reload(): Promise<void>;
    setError(message: string | null): void;
    /** Opens the delete confirm of the row. */
    askDelete(row: RevisionRow): void;
    /** Closes the delete confirm: cancelled, or confirmed before the delete runs. */
    closeDeleteConfirm(): void;
    /** Closes the drawer and the delete confirm and clears the view model (editor load and dispose). */
    reset(): void;
}

export const RevisionsPresenter = createAbstraction<IRevisionsPresenter>(
    "NavigationMenus/RevisionsPresenter"
);

export namespace RevisionsPresenter {
    export type Interface = IRevisionsPresenter;
    export type ViewModel = RevisionsVm;
}
