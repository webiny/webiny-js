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

export interface FlaggedPositionVm {
    index: number | null;
    total: number;
}

export interface CopySyncModeVm {
    value: string;
    options: SyncModeSelectOptionVm[];
    disabled: boolean;
    note: string | null;
    syncNowDisabledReason: string | null;
    busy: boolean;
    syncing: boolean;
    syncNowText: string;
}

export interface TombstoneVm {
    id: string;
    title: string;
    titleInherited: boolean;
    restorePending: boolean;
}

export interface NodeMarksVm {
    canMarkTranslated: boolean;
    canMarkReviewed: boolean;
}

export interface CopyEditorVm {
    active: boolean;
    reviewActive: boolean;
    filterItems: CopyTreeFilter[];
    editable: boolean;
    readOnlyReason: string | null;
    filter: CopyTreeFilter;
    progress: CopyProgress | null;
    flagCounts: CopyFlagCount[];
    modeNote: string | null;
    nextFlaggedDisabledReason: string | null;
    flaggedPosition: FlaggedPositionVm | null;
    selectedIds: string[];
    checkableIds: string[];
    mutedIds: string[];
    canMarkTranslated: boolean;
    canMarkReviewed: boolean;
    selectAllCount: number | null;
    syncMode: CopySyncModeVm | null;
    tombstones: TombstoneVm[];
    restoreDisabledReason: string | null;
    restoring: boolean;
    originalTitles: OriginalTitles;
    sourceLanguageLabel: string;
}

export interface ICopyEditorPresenter {
    vm: CopyEditorVm;
    attach(host: CopyEditorHost): void;
    start(): void;
    reset(): void;
    buildEnded(): void;
    treeReloaded(): void;
    isRestoring(): boolean;
    filter(): CopyFilterResult | null;
    setFilter(mode: CopyTreeFilter): void;
    selectFlagged(direction: FlaggedDirection): void;
    toggleSelected(id: string): void;
    selectAllShown(): void;
    clearSelection(): void;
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
