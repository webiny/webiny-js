import { createAbstraction } from "@webiny/feature/admin";
import type { ForcePublishSource } from "./ForcePublishSource.js";

// What the view passes in: the viewer's `editor` flag.
export interface ForcePublishPageInitParams {
    canManage: boolean;
}

export type ForcePublishPageStatus = "loading" | "ready" | "failed" | "noAccess";

// The open dialog: Add has no row; Edit and Remove name the row by its user and app.
export interface ForcePublishDialogRequest {
    kind: "add" | "edit" | "remove";
    userId: string | null;
    app: string | null;
}

export interface ForcePublishRowVm {
    // `userId:app`, unique in the list.
    id: string;
    userId: string;
    app: string;
    // The display name, `Deleted user` or the raw id.
    label: string;
    // A deleted user.
    muted: boolean;
    // The avatar initials of a found user; null for a deleted or not yet known user (icon avatar).
    initials: string | null;
    // `This user no longer exists` for a deleted user, else the team names, else null.
    subLine: string | null;
    // The app's label, or its raw id when no installed app registers it.
    appLabel: string;
    // The app's description of the targets, or the raw target names when the app is not registered.
    targetsLabel: string;
    // Only a row of a registered app can be edited: the targets are edited by the app's renderer.
    editable: boolean;
    editLabel: string;
    removeLabel: string;
}

export interface ForcePublishPageVm {
    status: ForcePublishPageStatus;
    // The header's `Add user`: only with `editor`, a loaded list and at least one registered app.
    canAdd: boolean;
    rows: ForcePublishRowVm[];
    // The list is loaded and has no row.
    empty: boolean;
    // The name lookup failed: the banner `Could not load user names.`.
    namesFailed: boolean;
    dialog: ForcePublishDialogRequest | null;
}

export interface IForcePublishPagePresenter extends ForcePublishSource {
    readonly vm: ForcePublishPageVm;
    init(params: ForcePublishPageInitParams): Promise<void>;
    // `Try again` after a failed load.
    reload(): Promise<void>;
    // `Try again` on the names banner: looks up only the ids that are still unresolved.
    retryNames(): Promise<void>;
    openAdd(): void;
    openEdit(userId: string, app: string): void;
    dispose(): void;
}

export const ForcePublishPagePresenter = createAbstraction<IForcePublishPagePresenter>(
    "Workflows/ForcePublishPagePresenter"
);

export namespace ForcePublishPagePresenter {
    export type Interface = IForcePublishPagePresenter;
    export type ViewModel = ForcePublishPageVm;
}
