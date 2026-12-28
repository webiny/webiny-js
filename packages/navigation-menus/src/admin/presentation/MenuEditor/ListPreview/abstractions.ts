import { createAbstraction } from "@webiny/feature/admin";
import type { ListNodePreviewIssue } from "~/admin/domain/ListNodePreview.js";
import type { EditorHost } from "~/admin/presentation/MenuEditor/EditorHost.js";

export type ListPreviewNotReady = "title" | "data" | "both";

export type ListPreviewRowReason = "noUrl" | "unsafeUrl";

export interface QueryInvalidPreviewSignal {
    hasDataIssue: boolean;
    hasQueryError: boolean;
}

export interface ListPreviewRow {
    key: string;
    title: string;
    url: string | null;
    reason: ListPreviewRowReason | null;
}

export interface ListPreviewVm {
    visible: boolean;
    requested: boolean;
    loading: boolean;
    title: string;
    rows: ListPreviewRow[];
    allRows: ListPreviewRow[];
    dialogOpen: boolean;
    shown: number;
    total: number | null;
    notReady: ListPreviewNotReady | null;
    issues: ListNodePreviewIssue[];
    generalIssues: string[];
    queryError: string | null;
    failed: boolean;
    signal: QueryInvalidPreviewSignal | null;
}

export interface IListPreviewPresenter {
    vm: ListPreviewVm;
    attach(host: EditorHost): void;
    load(): void;
    openDialog(): void;
    closeDialog(): void;
    reset(): void;
    dispose(): void;
}

export const ListPreviewPresenter = createAbstraction<IListPreviewPresenter>(
    "NavigationMenus/ListPreviewPresenter"
);

export namespace ListPreviewPresenter {
    export type Interface = IListPreviewPresenter;
    export type ViewModel = ListPreviewVm;
}
