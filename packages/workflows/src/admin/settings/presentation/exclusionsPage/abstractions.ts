import { createAbstraction } from "@webiny/feature/admin";
import type { ExclusionTab } from "~/admin/settings/model/list/ExclusionTab.js";
import type { ExclusionsEmptyVm } from "~/admin/settings/model/list/ExclusionsEmptyVm.js";
import type { SettingsUserVm } from "~/admin/settings/presentation/userNames/SettingsUserVm.js";
import type { ExclusionsSource } from "./ExclusionsSource.js";

export interface ExclusionsPageInitParams {
    canManage: boolean;
    timeZone: string;
}

export type ExclusionsPageStatus = "loading" | "ready" | "failed" | "noAccess";

export type ExclusionsSortDirection = "asc" | "desc";

export interface ExclusionDialogRequest {
    kind: "add" | "edit" | "remove";
    userId: string | null;
}

export interface ExclusionTabVm {
    id: ExclusionTab;
    label: "Active" | "Expired" | "All";
}

export interface ExclusionRowVm extends SettingsUserVm {
    reason: string;
    reasonMuted: boolean;
    untilLabel: string;
    untilTitle: string;
    status: "active" | "expired";
    statusLabel: "Active" | "Expired";
    editLabel: string;
    removeLabel: string;
}

export interface ExclusionsPageVm {
    status: ExclusionsPageStatus;
    canAdd: boolean;
    tab: ExclusionTab;
    tabs: ExclusionTabVm[];
    search: string;
    sortDirection: ExclusionsSortDirection;
    rows: ExclusionRowVm[];
    empty: ExclusionsEmptyVm | null;
    namesFailed: boolean;
    dialog: ExclusionDialogRequest | null;
}

export interface IExclusionsPagePresenter extends ExclusionsSource {
    readonly vm: ExclusionsPageVm;
    init(params: ExclusionsPageInitParams): Promise<void>;
    reload(): Promise<void>;
    retryNames(): Promise<void>;
    setTab(tab: ExclusionTab): void;
    setSearch(search: string): void;
    toggleSort(): void;
    openAdd(): void;
    openEdit(userId: string): void;
    dispose(): void;
}

export const ExclusionsPagePresenter = createAbstraction<IExclusionsPagePresenter>(
    "Workflows/ExclusionsPagePresenter"
);

export namespace ExclusionsPagePresenter {
    export type Interface = IExclusionsPagePresenter;
    export type ViewModel = ExclusionsPageVm;
}
