import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";
import type { PickerOption } from "~/components/picker/PickerOption.js";
import type { WorkflowPublishingOverride } from "~/settings/domain/types.js";
import type { ForcePublishTargetsRendererProps } from "~/settings/apps/abstractions.js";
import type { ForcePublishSource } from "~/settings/presentation/forcePublishPage/ForcePublishSource.js";

// The page as the source. The mode comes from the call: `openAdd()` or `openEdit(row)`.
export interface ForcePublishDialogInitParams {
    source: ForcePublishSource;
}

export interface ForcePublishDialogUserVm {
    value: string | null;
    selected: PickerOption | null;
    // The search results (Add); empty for Edit.
    options: PickerOption[];
    // Edit: the user cannot be changed.
    locked: boolean;
    // `Choose a user.` or `Could not load users.`, else null.
    error: string | null;
}

export interface ForcePublishDialogAppOptionVm {
    id: string;
    label: string;
}

export interface ForcePublishDialogAppVm {
    value: string | null;
    // Only the registered apps.
    options: ForcePublishDialogAppOptionVm[];
    // Edit: the app cannot be changed.
    locked: boolean;
    // `Choose an app.` or `This user can already force publish in this app.`, else null.
    error: string | null;
}

export interface ForcePublishDialogTargetsVm {
    // The picked app's renderer; null until an app is picked.
    Renderer: React.ComponentType<ForcePublishTargetsRendererProps> | null;
    value: string[];
    // `Choose at least one target.` after a save without targets, else null.
    error: string | null;
}

export interface ForcePublishDialogVm {
    title: string;
    user: ForcePublishDialogUserVm;
    app: ForcePublishDialogAppVm;
    targets: ForcePublishDialogTargetsVm;
    // The failed save's alert, else null.
    alert: string | null;
    // `Add`, `Save` or `Saving…`.
    confirmLabel: string;
    saving: boolean;
}

export interface IForcePublishDialogPresenter {
    readonly vm: ForcePublishDialogVm;
    init(params: ForcePublishDialogInitParams): void;
    openAdd(): void;
    openEdit(row: WorkflowPublishingOverride): void;
    searchUsers(search: string): void;
    setUser(userId: string | null): void;
    setApp(appId: string | null): void;
    setTargets(targets: string[]): void;
    submit(): Promise<void>;
    cancel(): void;
    dispose(): void;
}

export const ForcePublishDialogPresenter = createAbstraction<IForcePublishDialogPresenter>(
    "Workflows/ForcePublishDialogPresenter"
);

export namespace ForcePublishDialogPresenter {
    export type Interface = IForcePublishDialogPresenter;
    export type ViewModel = ForcePublishDialogVm;
}
