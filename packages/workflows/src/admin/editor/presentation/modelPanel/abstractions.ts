import { createAbstraction } from "@webiny/feature/admin";
import type { WorkflowModelRow } from "~/admin/editor/domain/types.js";
import type { WorkflowDraft } from "~/admin/editor/model/WorkflowDraft.js";
import type { WorkflowEditorAppAdapter } from "~/admin/editor/WorkflowEditorAppAdapter.js";

// The model list filter of the panel: every model, only with a workflow, only without.
export type ModelWorkflowFilter = "all" | "with" | "without";

export interface ModelRowVm {
    modelId: string;
    name: string;
    // `{n} steps` or `No workflow` (R280).
    subLine: string;
    bound: boolean;
    unsaved: boolean;
    active: boolean;
    // The row menu is off while a save or a dialog action runs, as the header's Delete is.
    actionsDisabled: boolean;
}

export interface IModelPanelViewModel {
    label: string;
    showSearch: boolean;
    search: string;
    // The All / With workflow / Without workflow control; the CMS only.
    showFilter: boolean;
    filter: ModelWorkflowFilter;
    rows: ModelRowVm[];
    loading: boolean;
    loadingMore: boolean;
    hasMore: boolean;
    // `No models match “{q}”.` or null.
    emptyText: string | null;
    // `Could not load workflows` when a search or a page failed, else null.
    error: string | null;
}

// The first page of the list: still loading, shown, or failed to load.
export type ModelListStatus = "loading" | "ready" | "failed";

// What the panel reads from the editor: the app, the open draft and whether the row menus are off.
export interface ModelPanelContext {
    app: WorkflowEditorAppAdapter;
    draft: WorkflowDraft;
    isBusy(): boolean;
}

export interface IModelPanelPresenter {
    readonly vm: IModelPanelViewModel;
    // The state of the first page; a later search, filter or page never changes it.
    readonly listStatus: ModelListStatus;
    // The message of a failed first page, else null.
    readonly listError: string | null;
    readonly selectedRow: WorkflowModelRow | null;
    readonly firstRow: WorkflowModelRow | null;
    // Loads the first page.
    init(context: ModelPanelContext): Promise<void>;
    setSearch(search: string): void;
    // Sets the filter and reloads the model list from the first page.
    setWorkflowFilter(filter: ModelWorkflowFilter): void;
    loadMore(): Promise<void>;
    retry(): Promise<void>;
    findRow(modelId: string): WorkflowModelRow | null;
    // Marks the row as the open one; does nothing for a model the list does not hold.
    select(modelId: string): void;
    // Updates the row of a model (and the open row) after its bound workflow changed.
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
