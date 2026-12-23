import type { TagProps } from "@webiny/admin-ui";
import { createAbstraction } from "@webiny/feature/admin";
import type { MenuCopiesData } from "~/admin/domain/MenuCopyItem.js";
import type { SyncMode } from "~/admin/domain/SyncMode.js";
import type { MenuLanguageOption } from "~/admin/presentation/MenuList/abstractions.js";
import type { DetachCopyPresenter } from "~/admin/presentation/Lifecycle/DetachCopy/abstractions.js";
import type { StatusTag } from "~/admin/presentation/statusTag.js";

export interface LanguageCopiesListener {
    /** After every `getMenuCopies` answer. */
    copiesRead(data: MenuCopiesData): void;
    /** After a create or a mode change only; the data carries the change. */
    copiesChanged(data: MenuCopiesData): void;
    /** After a detach from the drawer, once the drawer has read the copies again. */
    copyDetached(menuId: string): void;
    /** The editor answers its own menu's dirty state, the list always `false`. */
    hasUnsavedChanges(menuId: string): boolean;
    /** The editor answers whether it saves (every write waits), the list always `false`. */
    isSaving(): boolean;
}

export interface LanguageCopiesOpenInput {
    /** Any member of the group: the original or a copy. */
    menuId: string;
    listener: LanguageCopiesListener | null;
}

export type StatusTagVm = StatusTag;

export interface CopyRootVm {
    menuId: string;
    /** "<language> · original". */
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
    /** The changed settings' and custom fields' labels. */
    description: string | null;
    /** One per kind of change of the node. */
    tags: CopyTagVm[];
}

export interface SourceChangesVm {
    title: string;
    open: boolean;
    loading: boolean;
    /** A load finished with an answer; the list is only meaningful from then on. */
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

/** One option of the line's mode `Select`; an unknown mode is its only option, shown as it is. */
export interface SyncModeSelectOptionVm {
    label: string;
    value: string;
    /** A publishing mode without the publish permission. */
    disabled: boolean;
}

/** The sync error of a copy, as the view words it. */
export interface SyncErrorVm {
    message: string;
    /** An ISO date; the view formats it with `TimeAgo`. */
    at: string;
}

export interface CopyLineVm {
    menuId: string;
    languageLabel: string;
    status: StatusTagVm;
    tags: CopyTagVm[];
    progress: CopyProgressVm | null;
    /** The raw mode; an unknown one is shown as it is, with the `Select` disabled. */
    syncMode: string;
    /** The publishing modes a pick is ignored for now because of unsaved changes; the options stay enabled. */
    blockedSyncModes: SyncMode[];
    /** The `Select` options: the known modes, or the unknown mode alone. */
    syncModeSelectOptions: SyncModeSelectOptionVm[];
    /** The selected mode's description (the `Select` `description` prop). */
    syncModeDescription: string | null;
    /** Why a publishing mode is off or blocked, or the select is disabled (the `Select` `note` prop). */
    syncModeNote: string | null;
    syncModeDisabled: boolean;
    syncNowDisabledReason: string | null;
    canDetach: boolean;
    detachDisabledReason: string | null;
    busy: boolean;
    /** "Sync now" runs (not a mode change); the button shows "Syncing…". */
    syncing: boolean;
    /** The "Sync now" button text: "Syncing…" while it runs. */
    syncNowText: string;
    /** The sync error's retry text: "Syncing…" while "Sync now" runs. */
    retryText: string;
    actionError: string | null;
    syncError: SyncErrorVm | null;
    /** `null` when the original has no changes for this copy. */
    changes: SourceChangesVm | null;
}

/** One option of the create dialog's language `Select`. */
export interface CreateCopyLanguageSelectOptionVm {
    label: string;
    value: string;
}

export interface CreateCopyVm {
    languageOptions: MenuLanguageOption[];
    /** The language `Select` options: each language as its name and code. */
    languageSelectOptions: CreateCopyLanguageSelectOptionVm[];
    language: string | null;
    /** The toast after a create: the picked language's name, else its code. */
    createdText: string;
    /** True only once the languages are read and none is left. */
    noLanguages: boolean;
    languagesLoading: boolean;
    /** The languages read failed; the next create dialog reads them again. */
    languagesError: string | null;
    syncMode: SyncMode;
    syncModeOptions: SyncModeOptionVm[];
    syncModeNote: string | null;
    preflight: string | null;
    preflightLoading: boolean;
    languageError: string | null;
    creating: boolean;
    error: string | null;
    /** The danger alert under the form: the error, else the language error. */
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
    /** The "Create language copy" dialog; `null` while closed. */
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
    /**
     * Opens the Detach dialog on a copy line. After a detach `onDetached` gets the copy's title and
     * language label, the copies are read again and the listener hears `copyDetached`.
     */
    openDetach(menuId: string, onDetached?: DetachCopyPresenter.DetachedListener): void;
    openCreate(): void;
    closeCreate(): void;
    setCreateLanguage(language: string): void;
    setCreateSyncMode(syncMode: SyncMode): void;
    /** The new copy's menu id; null when it failed. */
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
