import { createAbstraction } from "@webiny/feature/admin";
import type { WorkflowModelRow } from "~/admin/editor/domain/types.js";
import type { WorkflowDraft } from "~/admin/editor/model/WorkflowDraft.js";
import type { WorkflowEditorAppAdapter } from "~/admin/editor/WorkflowEditorAppAdapter.js";

export type ModelWorkflowFilter = "all" | "with" | "without";

export interface ModelRowVm {
    modelId: string;
    name: string;
    subLine: string;
    bound: boolean;
    unsaved: boolean;
    active: boolean;
    actionsDisabled: boolean;
}

export interface IModelPanelViewModel {
    label: string;
    showSearch: boolean;
    search: string;
    showFilter: boolean;
    filter: ModelWorkflowFilter;
    rows: ModelRowVm[];
    loading: boolean;
    loadingMore: boolean;
    hasMore: boolean;
    emptyText: string | null;
    error: string | null;
}

export type ModelListStatus = "loading" | "ready" | "failed";

export interface ModelPanelContext {
    app: WorkflowEditorAppAdapter;
    draft: WorkflowDraft;
    isBusy(): boolean;
}

export interface IModelPanelPresenter {
    readonly vm: IModelPanelViewModel;
    readonly listStatus: ModelListStatus;
    readonly listError: string | null;
    readonly selectedRow: WorkflowModelRow | null;
    readonly firstRow: WorkflowModelRow | null;
    init(context: ModelPanelContext): Promise<void>;
    setSearch(search: string): void;
    setWorkflowFilter(filter: ModelWorkflowFilter): void;
    loadMore(): Promise<void>;
    retry(): Promise<void>;
    findRow(modelId: string): WorkflowModelRow | null;
    select(modelId: string): void;
    bindWorkflow(modelId: string, workflow: WorkflowModelRow["workflow"]): void;
    dispose(): void;
}

export const ModelPanelPresenter = createAbstraction<IModelPanelPresenter>(
    "Workflows/ModelPanelPresenter"
);

export namespace ModelPanelPresenter {
    export type Interface = IModelPanelPresenter;
    export type ViewModel = IModelPanelViewModel;
}
