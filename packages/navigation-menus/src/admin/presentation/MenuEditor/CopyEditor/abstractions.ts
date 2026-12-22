import { createAbstraction } from "@webiny/feature/admin";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import type { SyncModeSelectOptionVm } from "~/admin/presentation/LanguageCopies/abstractions.js";
import type { CopyEditorHost } from "~/admin/presentation/MenuEditor/CopyEditorHost.js";
import type { CopyFilterResult } from "./CopyTreeReview.js";
import type { CopyFlagCount } from "./CopyTreeReview.js";
import type { CopyProgress } from "./CopyTreeReview.js";
import type { CopyTreeFilter } from "./CopyTreeReview.js";
import type { OriginalTitles } from "./OriginalTitles.js";

export type FlaggedDirection = "next" | "previous";

/** The selected node's place among the shown flagged nodes; `index` is 1-based. */
export interface FlaggedPositionVm {
    /** Null when the selected node is not one of the shown flagged nodes. */
    index: number | null;
    total: number;
}

export interface CopySyncModeVm {
    value: string;
    options: SyncModeSelectOptionVm[];
    /** The `Select` is disabled. */
    disabled: boolean;
    note: string | null;
    syncNowDisabledReason: string | null;
    /** A mode change or "Sync now" is running. */
    busy: boolean;
    /** "Sync now" runs (not a mode change); the button shows "Syncing…". */
    syncing: boolean;
    /** The "Sync now" button text: "Syncing…" while it runs. */
    syncNowText: string;
}

export interface TombstoneVm {
    id: string;
    title: string;
    /** The node has no title of its own: this is its target's title or its type's label. */
    titleInherited: boolean;
    /** Restored; the next sync brings the node back, so it offers no Restore. */
    restorePending: boolean;
}

/** The marks one node offers outside the node form; both false when the copy is not editable. */
export interface NodeMarksVm {
    canMarkTranslated: boolean;
    canMarkReviewed: boolean;
}

export interface CopyEditorVm {
    /** The open menu is a copy's latest revision. */
    active: boolean;
    /**
     * Any menu's latest revision: the flag Tags, "Next flagged" and the filter. An original
     * has no bar, mode note, sync kinds or checkboxes.
     */
    reviewActive: boolean;
    /** The filter's modes: All and Flagged in an original, plus Changed by sync in a copy. */
    filterItems: CopyTreeFilter[];
    /** Marks, restore, mode and "Sync now" work: active, not read-only and not saving. */
    editable: boolean;
    /** Why the editor is read-only; null when it is not, and while it is saving. */
    readOnlyReason: string | null;
    filter: CopyTreeFilter;
    /** Null without nodes and in an original. */
    progress: CopyProgress | null;
    flagCounts: CopyFlagCount[];
    /** What the copy's sync mode does, for the strip; null without a copy line. */
    modeNote: string | null;
    nextFlaggedDisabledReason: string | null;
    flaggedPosition: FlaggedPositionVm | null;
    selectedIds: string[];
    checkableIds: string[];
    mutedIds: string[];
    canMarkTranslated: boolean;
    canMarkReviewed: boolean;
    /** The "Select all (n)" count under a filter; null without a filter or without checkable nodes. */
    selectAllCount: number | null;
    syncMode: CopySyncModeVm | null;
    tombstones: TombstoneVm[];
    /** Why Restore is disabled; null when enabled or while saving or restoring (see `editable`). */
    restoreDisabledReason: string | null;
    restoring: boolean;
    originalTitles: OriginalTitles;
    sourceLanguageLabel: string;
}

/**
 * The review of a copy: flags, filter, selection, marks, sync mode and restore;
 * an original gets the flags, the walk and the filter only.
 */
export interface ICopyEditorPresenter {
    vm: CopyEditorVm;
    /** Called by the editor presenter's constructor. */
    attach(host: CopyEditorHost): void;
    /** Resets the filter and the selection and reads the original's titles. */
    start(): void;
    /** Drops the state and every answer still on its way. */
    reset(): void;
    /** A build ended: reads the copies again. */
    buildEnded(): void;
    /** The tree was reloaded quietly: reads the original's titles again. */
    treeReloaded(): void;
    /** A restore request runs; reads no view model. The editor refuses edits and Save meanwhile. */
    isRestoring(): boolean;
    /** The filter's result; reads the tree only, never a view model. */
    filter(): CopyFilterResult | null;
    setFilter(mode: CopyTreeFilter): void;
    selectFlagged(direction: FlaggedDirection): void;
    toggleSelected(id: string): void;
    selectAllShown(): void;
    clearSelection(): void;
    /** The marks the node offers now. */
    marksFor(id: string): NodeMarksVm;
    markTranslated(ids: string[]): void;
    markReviewed(ids: string[]): void;
    setSyncMode(mode: SyncMode): Promise<void>;
    syncNow(): Promise<void>;
    restore(ids: string[]): Promise<void>;
}

export const CopyEditorPresenter = createAbstraction<ICopyEditorPresenter>(
    "NavigationMenus/CopyEditorPresenter"
);

export namespace CopyEditorPresenter {
    export type Interface = ICopyEditorPresenter;
    export type ViewModel = CopyEditorVm;
}
