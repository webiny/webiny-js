import type { TagProps } from "@webiny/admin-ui";
import { createAbstraction } from "@webiny/feature/admin";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import type { DetachCopyPresenter } from "~/admin/presentation/Lifecycle/DetachCopy/abstractions.js";
import type { StatusTag } from "~/admin/presentation/statusTag.js";

export interface LanguageCopiesListener {
    copiesRead(data: MenuCopiesData): void;
    copiesChanged(data: MenuCopiesData): void;
    copyDetached(menuId: string): void;
    hasUnsavedChanges(menuId: string): boolean;
    isSaving(): boolean;
}

export interface LanguageCopiesOpenInput {
    menuId: string;
    listener: LanguageCopiesListener | null;
}

export type StatusTagVm = StatusTag;

export interface CopyRootVm {
    menuId: string;
    label: string;
    title: string;
    status: StatusTagVm;
}

export interface CopyTagVm {
    text: string;
    variant: TagProps["variant"];
    tooltip: string | null;
}

export interface CopyProgressVm {
    percent: number;
    text: string;
}

export interface SourceChangeVm {
    key: string;
    title: string;
    description: string | null;
    tags: CopyTagVm[];
}

export interface SourceChangesVm {
    title: string;
    open: boolean;
    loading: boolean;
    loaded: boolean;
    error: string | null;
    items: SourceChangeVm[];
}

export interface SyncModeOptionVm {
    value: SyncMode;
    label: string;
    description: string;
    disabled: boolean;
}

export interface SyncModeSelectOptionVm {
    label: string;
    value: string;
    disabled: boolean;
}

export interface SyncErrorVm {
    message: string;
    at: string;
}

export interface CopyLineVm {
    menuId: string;
    languageLabel: string;
    status: StatusTagVm;
    tags: CopyTagVm[];
    progress: CopyProgressVm | null;
    syncMode: string;
    blockedSyncModes: SyncMode[];
    syncModeSelectOptions: SyncModeSelectOptionVm[];
    syncModeDescription: string | null;
    syncModeNote: string | null;
    syncModeDisabled: boolean;
    syncNowDisabledReason: string | null;
    canDetach: boolean;
    detachDisabledReason: string | null;
    busy: boolean;
    syncing: boolean;
    syncNowText: string;
    retryText: string;
    actionError: string | null;
    syncError: SyncErrorVm | null;
    changes: SourceChangesVm | null;
}

export interface CreateCopyLanguageSelectOptionVm {
    label: string;
    value: string;
}

export interface CreateCopyVm {
    languageSelectOptions: CreateCopyLanguageSelectOptionVm[];
    language: string | null;
    createdText: string;
    noLanguages: boolean;
    languagesLoading: boolean;
    languagesError: string | null;
    syncMode: SyncMode;
    syncModeOptions: SyncModeOptionVm[];
    syncModeNote: string | null;
    preflight: string | null;
    creating: boolean;
    alert: string | null;
    canSubmit: boolean;
}

export interface LanguageCopiesVm {
    open: boolean;
    loading: boolean;
    loadError: string | null;
    root: CopyRootVm | null;
    copies: CopyLineVm[];
    createDisabledReason: string | null;
    create: CreateCopyVm | null;
}

export interface ILanguageCopiesPresenter {
    vm: LanguageCopiesVm;
    readonly detach: DetachCopyPresenter.Interface;
    open(input: LanguageCopiesOpenInput): void;
    close(): void;
    setSyncMode(menuId: string, syncMode: SyncMode): Promise<void>;
    syncNow(menuId: string): Promise<void>;
    toggleChanges(menuId: string, open: boolean): void;
    openDetach(menuId: string, onDetached?: DetachCopyPresenter.DetachedListener): void;
    openCreate(): void;
    closeCreate(): void;
    setCreateLanguage(language: string): void;
    setCreateSyncMode(syncMode: SyncMode): void;
    createCopy(): Promise<string | null>;
    dispose(): void;
}

export const LanguageCopiesPresenter = createAbstraction<ILanguageCopiesPresenter>(
    "NavigationMenus/LanguageCopiesPresenter"
);

export namespace LanguageCopiesPresenter {
    export type Interface = ILanguageCopiesPresenter;
    export type ViewModel = LanguageCopiesVm;
    export type Listener = LanguageCopiesListener;
    export type OpenInput = LanguageCopiesOpenInput;
}
