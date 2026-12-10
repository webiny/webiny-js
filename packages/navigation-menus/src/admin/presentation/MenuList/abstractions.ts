import { createAbstraction } from "@webiny/feature/admin";
import type { IListViewModel } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import type { MenuStatusKind } from "./menuStatusState.js";
import type { MenuBuildState, MenuGroupBuildFailures } from "./menuBuildState.js";
import type { MenuTranslationState } from "./menuTranslationState.js";
import type { LanguageCopiesPresenter } from "../LanguageCopies/abstractions.js";

export type MenuStatusFilter = "all" | "draft" | "published" | "changesPending" | "needsAttention";

/** The list presenter's filter keys; "all" and "All languages" clear the key. */
export interface MenuListFilters {
    status?: MenuStatusFilter;
    language?: string;
}

/** The "No language" option, last in the language filter (designer answer 6). */
export const NO_LANGUAGE_FILTER = "none";

export interface MenuModifiedState {
    bySync: boolean;
    name: string | null;
    savedOn: string;
}

export interface MenuListRow {
    id: string;
    title: string;
    slug: string;
    savedOn: string;
    summary: MenuSummary;
    /** "Any language" without a language; the language name when known, else the code. */
    languageLabel: string;
    status: MenuStatusKind;
    build: MenuBuildState;
    groupBuildFailures: MenuGroupBuildFailures | null;
    translation: MenuTranslationState;
    /** The menu needs attention, or (an original) a language of its group failed to build (designer answer 8). */
    needsAttention: boolean;
    /** A root kept only as context by a filter: muted, no status tag (designer answer 5). */
    context: boolean;
    modified: MenuModifiedState;
    canOpen: boolean;
    canDelete: boolean;
    deleteDisabledReason: string | null;
    canRebuild: boolean;
    rebuildDisabledReason: string | null;
    /** Roots only; [] on copies and orphan copies. */
    copies: MenuListRow[];
}

export interface MenuLanguageOption {
    code: string;
    label: string;
}

export interface MenuDeleteBlockedCopy {
    menuId: string;
    title: string;
    languageLabel: string;
}

export interface MenuDeleteConfirmState {
    kind: "confirm";
    menuId: string;
    title: string;
    /** The identifier the confirm text names. */
    slug: string;
    deleting: boolean;
    error: string | null;
}

export interface MenuDeleteBlockedState {
    kind: "blocked";
    menuId: string;
    title: string;
    copies: MenuDeleteBlockedCopy[];
}

export type MenuDeleteDialogState = MenuDeleteConfirmState | MenuDeleteBlockedState;

/** The DataTable's expanded state: `true` expands every group, else a map of row ids. */
export type MenuListExpanded = Record<string, boolean> | true;

export interface MenuListPermissions {
    canRead: boolean;
    canCreate: boolean;
    canDelete: boolean;
    canReadSettings: boolean;
}

export interface MenuListViewModel {
    list: IListViewModel<MenuListRow>;
    truncated: boolean;
    languageOptions: MenuLanguageOption[];
    permissions: MenuListPermissions;
    deleteDialog: MenuDeleteDialogState | null;
    /** DataTable `expanded` (controlled); groups with a context root are expanded. */
    expanded: Record<string, boolean>;
}

/** The outcome of a row "Rebuild": the error message, or `null` when the rebuild was requested. */
export interface MenuRebuildResult {
    error: string | null;
}

export interface IMenuListPresenter {
    vm: MenuListViewModel;
    /** The list presenter's own actions, passed to ListView as they are. */
    actions: ListPresenter.Actions;
    init(): void;
    /** Stops telling the assistant about the menu list. */
    dispose(): void;
    refresh(): Promise<void>;
    requestDelete(menuId: string): void;
    confirmDelete(): Promise<void>;
    closeDeleteDialog(): void;
    /**
     * Requests a rebuild and shows the group as building, without a read: the build message reads
     * it back when the build ends. Never throws.
     */
    rebuild(menuId: string): Promise<MenuRebuildResult>;
    setExpanded(expanded: MenuListExpanded): void;
    /** The language copies drawer's presenter; the list is its host (Decision 5). */
    languageCopies: LanguageCopiesPresenter.Interface;
    /** Opens the drawer on the original's group; no list read (Decision 5). */
    openLanguageCopies(menuId: string): void;
}

export const MenuListPresenter = createAbstraction<IMenuListPresenter>(
    "NavigationMenus/MenuListPresenter"
);

export namespace MenuListPresenter {
    export type Interface = IMenuListPresenter;
    export type ViewModel = MenuListViewModel;
}
