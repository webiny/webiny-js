import { createAbstraction } from "@webiny/feature/admin";
import type { IListViewModel } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { ListPresenter } from "@webiny/app-admin/presentation/listPresenter/abstractions.js";
import type { MenuStatusKind } from "~/admin/domain/MenuStatusState.js";
import type { MenuBuildStateValue } from "~/admin/domain/MenuBuildState.js";
import type { MenuGroupBuildFailures } from "~/admin/domain/MenuBuildState.js";
import type { MenuTranslationStateValue } from "~/admin/domain/MenuTranslationState.js";
import type { LanguageCopiesPresenter } from "~/admin/presentation/LanguageCopies/abstractions.js";
import type { DetachCopyPresenter } from "~/admin/presentation/Lifecycle/DetachCopy/abstractions.js";
import type { DuplicateMenuPresenter } from "~/admin/presentation/Lifecycle/DuplicateMenu/abstractions.js";
import type { DeleteMenuPresenter } from "~/admin/presentation/Lifecycle/DeleteMenu/abstractions.js";

export type MenuStatusFilter = "all" | "draft" | "published" | "changesPending" | "needsAttention";

/** The list presenter's filter keys; "all" and "All languages" clear the key. */
export interface MenuListFilters {
    status?: MenuStatusFilter;
    language?: string;
}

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
    /** An original, or a menu without copies; a copy is not. */
    isRoot: boolean;
    /** "Any language" without a language; the language name when known, else the code. */
    languageLabel: string;
    status: MenuStatusKind;
    build: MenuBuildStateValue;
    groupBuildFailures: MenuGroupBuildFailures | null;
    translation: MenuTranslationStateValue;
    /** The menu needs attention, or (an original) a language of its group failed to build. */
    needsAttention: boolean;
    context: boolean;
    modified: MenuModifiedState;
    canOpen: boolean;
    canDelete: boolean;
    deleteDisabledReason: string | null;
    canRebuild: boolean;
    rebuildDisabledReason: string | null;
    /** A duplicate that stopped before it finished; only Retry and Delete apply. */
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
    requestDelete(menuId: string, onDeleted?: DeleteMenuPresenter.DeletedListener): void;
    delete: DeleteMenuPresenter.Interface;
    /**
     * Requests a rebuild and shows the group as building, without a read: the build message reads
     * it back when the build ends. Never throws.
     */
    rebuild(menuId: string): Promise<MenuRebuildResult>;
    setExpanded(expanded: MenuListExpanded): void;
    languageCopies: LanguageCopiesPresenter.Interface;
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
