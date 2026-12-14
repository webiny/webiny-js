import { createAbstraction } from "@webiny/feature/admin";
import type { IListViewModel } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { MenuSummary } from "~/admin/domain/MenuSummary.js";
import type { MenuStatusKind } from "./menuStatusState.js";
import type { MenuBuildState, MenuGroupBuildFailures } from "./menuBuildState.js";
import type { MenuTranslationState } from "./menuTranslationState.js";
import type { LanguageCopiesPresenter } from "../LanguageCopies/abstractions.js";
import type { DetachCopyPresenter } from "../Lifecycle/DetachCopy/abstractions.js";
import type { DuplicateMenuPresenter } from "../Lifecycle/DuplicateMenu/abstractions.js";
import type { DeleteMenuPresenter } from "../Lifecycle/DeleteMenu/abstractions.js";
import type { DeletedMenu } from "../Lifecycle/DeleteMenu/DeletedMenu.js";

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
    /** A duplicate that stopped before it finished; only Retry and Delete apply (Decision 12). */
    stoppedDuplicate: boolean;
    /** Set on every row of a running duplicate: Menu settings, Language copies, Duplicate, Detach. */
    duplicatingDisabledReason: string | null;
    canDuplicate: boolean;
    duplicateDisabledReason: string | null;
    /** Copies only. */
    canDetach: boolean;
    detachDisabledReason: string | null;
    canRetryDuplicate: boolean;
    retryDisabledReason: string | null;
    /** Roots only; [] on copies and orphan copies. */
    copies: MenuListRow[];
}

export interface MenuLanguageOption {
    code: string;
    label: string;
}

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
    /** DataTable `expanded` (controlled); groups with a context root are expanded. */
    expanded: Record<string, boolean>;
    /** The "Code changed" line above the list; `null` when there is nothing to show. */
    codeChanged: string | null;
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
    /** Opens the delete dialogs on a row; an original with copies gets the blocked dialog. */
    requestDelete(menuId: string, onDeleted?: (menu: DeletedMenu) => void): void;
    /** The delete dialogs' presenter (Decision 1). */
    delete: DeleteMenuPresenter.Interface;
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
    /** The Detach dialog's presenter. */
    detach: DetachCopyPresenter.Interface;
    /** The Duplicate dialog's presenter. */
    duplicate: DuplicateMenuPresenter.Interface;
    /**
     * Retries a stopped duplicate and shows the group as running. Never throws; the view toasts a
     * failure.
     */
    retryDuplicate(menuId: string): Promise<MenuRebuildResult>;
    /**
     * Opens the Detach dialog on a copy; the blocked dialog steps aside while it is open (the view).
     * `onDetached` gets the copy's title and language label after a detach.
     */
    openDetach(menuId: string, onDetached?: DetachCopyPresenter.DetachedListener): void;
    openDuplicate(menuId: string): void;
    /** A copy was detached: it leaves the blocked dialog and the list is read again. */
    detached(menuId: string): Promise<void>;
}

export const MenuListPresenter = createAbstraction<IMenuListPresenter>(
    "NavigationMenus/MenuListPresenter"
);

export namespace MenuListPresenter {
    export type Interface = IMenuListPresenter;
    export type ViewModel = MenuListViewModel;
}
