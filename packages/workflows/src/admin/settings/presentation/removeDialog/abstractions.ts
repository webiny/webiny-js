import { createAbstraction } from "@webiny/feature/admin";
import type { ExclusionsSource } from "~/admin/settings/presentation/exclusionsPage/ExclusionsSource.js";

export interface RemoveExclusionDialogInitParams {
    source: ExclusionsSource;
    userId: string;
}

export interface RemoveExclusionDialogVm {
    title: string;
    body: string;
    alert: string | null;
    removing: boolean;
}

export interface IRemoveExclusionDialogPresenter {
    readonly vm: RemoveExclusionDialogVm;
    init(params: RemoveExclusionDialogInitParams): void;
    confirm(): Promise<void>;
    cancel(): void;
    dispose(): void;
}

export const RemoveExclusionDialogPresenter = createAbstraction<IRemoveExclusionDialogPresenter>(
    "Workflows/RemoveExclusionDialogPresenter"
);

export namespace RemoveExclusionDialogPresenter {
    export type Interface = IRemoveExclusionDialogPresenter;
    export type ViewModel = RemoveExclusionDialogVm;
}
