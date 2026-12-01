import { createAbstraction } from "@webiny/feature/admin";
import type { ForcePublishSource } from "~/settings/presentation/forcePublishPage/ForcePublishSource.js";

// The page as the source and the row that is removed.
export interface RemoveForcePublishDialogInitParams {
    source: ForcePublishSource;
    userId: string;
    app: string;
}

export interface RemoveForcePublishDialogVm {
    // `Remove force publish?`.
    title: string;
    body: string;
    // The failed remove's alert, else null.
    alert: string | null;
    removing: boolean;
}

export interface IRemoveForcePublishDialogPresenter {
    readonly vm: RemoveForcePublishDialogVm;
    init(params: RemoveForcePublishDialogInitParams): void;
    confirm(): Promise<void>;
    // Cancel, `Close` and Escape; ignored while removing.
    cancel(): void;
    dispose(): void;
}

export const RemoveForcePublishDialogPresenter =
    createAbstraction<IRemoveForcePublishDialogPresenter>(
        "Workflows/RemoveForcePublishDialogPresenter"
    );

export namespace RemoveForcePublishDialogPresenter {
    export type Interface = IRemoveForcePublishDialogPresenter;
    export type ViewModel = RemoveForcePublishDialogVm;
}
