import { createAbstraction } from "@webiny/feature/admin";
import type { StatusTag } from "~/admin/presentation/statusTag.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";

export type RevisionPublishAction = "publish" | "rollback";

export interface RevisionRow {
    id: string;
    version: number;
    status: string;
    savedBy: string | null;
    bySync: boolean;
    syncedFrom: string | null;
    savedOn: string;
    isLatest: boolean;
    statusTag: StatusTag;
    isCurrent: boolean;
    publishAction: RevisionPublishAction | null;
    publishDisabledReason: string | null;
    unpublishVisible: boolean;
    unpublishDisabledReason: string | null;
    deleteDisabledReason: string | null;
}

export interface RevisionDeleteConfirm {
    revisionId: string;
    title: string;
}

export interface RevisionsVm {
    open: boolean;
    loading: boolean;
    rows: RevisionRow[];
    error: string | null;
    deleteConfirm: RevisionDeleteConfirm | null;
}

export interface IRevisionsPresenter {
    vm: RevisionsVm;
    attach(host: EditorHost): void;
    show(): Promise<void>;
    hide(): void;
    reload(): Promise<void>;
    setError(message: string | null): void;
    askDelete(row: RevisionRow): void;
    closeDeleteConfirm(): void;
    reset(): void;
}

export const RevisionsPresenter = createAbstraction<IRevisionsPresenter>(
    "NavigationMenus/RevisionsPresenter"
);

export namespace RevisionsPresenter {
    export type Interface = IRevisionsPresenter;
    export type ViewModel = RevisionsVm;
}
