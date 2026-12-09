import { createAbstraction } from "@webiny/feature/admin";
import type { ListNodePreviewIssue } from "~/admin/domain/ListNodePreview.js";
import type { EditorHost } from "../EditorHost.js";

/** What the not ready state names as missing (Decision 9, check N4). */
export type ListPreviewNotReady = "title" | "data" | "both";

/** Why a row has no URL: the type gave none, or the URL failed the safety check. */
export type ListPreviewRowReason = "noUrl" | "unsafeUrl";

/** What the invalid query state reads from the preview (Decision 10); the last answer's. */
export interface QueryInvalidPreviewSignal {
    hasDataIssue: boolean;
    hasQueryError: boolean;
}

export interface ListPreviewRow {
    key: string;
    title: string;
    url: string | null;
    reason: ListPreviewRowReason | null;
}

export interface ListPreviewVm {
    /** The selected node's type expands and the user may edit menus. */
    visible: boolean;
    /** The user asked for the selected node's preview (or the tree loaded it); false: idle. */
    requested: boolean;
    loading: boolean;
    /** The selected node's title, for the dialog's heading. */
    title: string;
    /** The first rows. */
    rows: ListPreviewRow[];
    /** Every returned row, for the "Show all (n)" dialog. */
    allRows: ListPreviewRow[];
    /** The "Show all (n)" dialog is open. */
    dialogOpen: boolean;
    /** The returned rows. */
    shown: number;
    /** The answer's `totalCount`; null when the type does not count. */
    total: number | null;
    notReady: ListPreviewNotReady | null;
    /** The answer's issues, as the API sent them. */
    issues: ListNodePreviewIssue[];
    /** Issue messages that map to no field; empty while not ready. */
    generalIssues: string[];
    queryError: string | null;
    /** The last request failed. */
    failed: boolean;
    /** The last answer's signal, kept while a newer request loads (check N10). */
    signal: QueryInvalidPreviewSignal | null;
}

export interface IListPreviewPresenter {
    vm: ListPreviewVm;
    /** Called by the editor presenter's constructor; follows the host's selected node. */
    attach(host: EditorHost): void;
    /** Marks the selection requested and requests its preview now; edits then follow it. */
    load(): void;
    /** Requests the selected node's preview now (the loaded state); same as `load`. */
    refresh(): void;
    openDialog(): void;
    closeDialog(): void;
    /** Drops the preview (called by the editor load). */
    reset(): void;
    dispose(): void;
}

export const ListPreviewPresenter = createAbstraction<IListPreviewPresenter>(
    "NavigationMenus/ListPreviewPresenter"
);

export namespace ListPreviewPresenter {
    export type Interface = IListPreviewPresenter;
    export type ViewModel = ListPreviewVm;
}
