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
    isRoot: boolean;
    languageLabel: string;
    status: MenuStatusKind;
    build: MenuBuildStateValue;
    groupBuildFailures: MenuGroupBuildFailures | null;
    translation: MenuTranslationStateValue;
    needsAttention: boolean;
    context: boolean;
    modified: MenuModifiedState;
    canOpen: boolean;
    canDelete: boolean;
    deleteDisabledReason: string | null;
    canRebuild: boolean;
    rebuildDisabledReason: string | null;
    stoppedDuplicate: boolean;
    duplicatingDisabledReason: string | null;
    canDuplicate: boolean;
    duplicateDisabledReason: string | null;
    canDetach: boolean;
    detachDisabledReason: string | null;
    canRetryDuplicate: boolean;
    retryDisabledReason: string | null;
    copies: MenuListRow[];
}

export interface MenuLanguageOption {
    code: string;
    label: string;
}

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
    expanded: Record<string, boolean>;
    codeChanged: string | null;
}

export interface MenuRebuildResult {
    error: string | null;
}

export interface IMenuListPresenter {
    vm: MenuListViewModel;
    actions: ListPresenter.Actions;
    init(): void;
    dispose(): void;
    refresh(): Promise<void>;
    requestDelete(menuId: string, onDeleted?: DeleteMenuPresenter.DeletedListener): void;
    delete: DeleteMenuPresenter.Interface;
    rebuild(menuId: string): Promise<MenuRebuildResult>;
    setExpanded(expanded: MenuListExpanded): void;
    languageCopies: LanguageCopiesPresenter.Interface;
    openLanguageCopies(menuId: string): void;
    detach: DetachCopyPresenter.Interface;
    duplicate: DuplicateMenuPresenter.Interface;
    retryDuplicate(menuId: string): Promise<MenuRebuildResult>;
    openDetach(menuId: string, onDetached?: DetachCopyPresenter.DetachedListener): void;
    openDuplicate(menuId: string): void;
    detached(menuId: string): Promise<void>;
}

export const MenuListPresenter = createAbstraction<IMenuListPresenter>(
    "NavigationMenus/MenuListPresenter"
);

export namespace MenuListPresenter {
    export type Interface = IMenuListPresenter;
    export type ViewModel = MenuListViewModel;
}
