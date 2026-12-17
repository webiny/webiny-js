import { createAbstraction } from "@webiny/feature/admin";
import type { PickerOption } from "~/admin/components/picker/PickerOption.js";
import type { ExclusionsSource } from "~/admin/settings/presentation/exclusionsPage/ExclusionsSource.js";

export type ExclusionDialogMode = "add" | "edit";

export interface ExclusionDialogInitParams {
    source: ExclusionsSource;
    mode: ExclusionDialogMode;
    userId: string | null;
}

export interface ExclusionDialogUserVm {
    value: string | null;
    selected: PickerOption | null;
    options: PickerOption[];
    locked: boolean;
    error: string | null;
}

export interface ExclusionDialogNoteVm {
    kind: "expired" | "deletedUser";
    text: string;
}

export interface ExclusionDialogVm {
    title: string;
    user: ExclusionDialogUserVm;
    reason: string;
    date: string | null;
    minDate: Date;
    dateError: string | null;
    dateHint: string;
    showClear: boolean;
    note: ExclusionDialogNoteVm | null;
    alert: string | null;
    confirmLabel: string;
    saving: boolean;
}

export interface IExclusionDialogPresenter {
    readonly vm: ExclusionDialogVm;
    init(params: ExclusionDialogInitParams): void;
    searchUsers(search: string): void;
    setUser(userId: string | null): void;
    setReason(reason: string): void;
    setDate(date: string | null): void;
    clearDate(): void;
    submit(): Promise<void>;
    removeEntry(): void;
    cancel(): void;
    dispose(): void;
}

export const ExclusionDialogPresenter = createAbstraction<IExclusionDialogPresenter>(
    "Workflows/ExclusionDialogPresenter"
);

export namespace ExclusionDialogPresenter {
    export type Interface = IExclusionDialogPresenter;
    export type ViewModel = ExclusionDialogVm;
}
