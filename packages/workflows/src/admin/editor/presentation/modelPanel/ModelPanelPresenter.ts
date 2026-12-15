import { makeAutoObservable } from "mobx";
import { observableRef } from "mobx";
import type { BaseError } from "@webiny/feature/admin";
import type { WorkflowModelPage } from "~/admin/editor/domain/types.js";
import type { WorkflowModelRow } from "~/admin/editor/domain/types.js";
import { ListWorkflowModelsUseCase } from "~/admin/editor/useCases/listWorkflowModels/abstractions.js";
import { MODEL_PAGE_SIZE } from "~/admin/editor/presentation/editor/constants.js";
import { MODELS_FAILURE_MESSAGE } from "~/admin/editor/presentation/editor/constants.js";
import { SEARCH_DEBOUNCE_MS } from "~/admin/editor/presentation/editor/constants.js";
import { ModelPanelPresenter as Abstraction } from "./abstractions.js";
import type { IModelPanelViewModel } from "./abstractions.js";
import type { ModelListStatus } from "./abstractions.js";
import type { ModelRowVm } from "./abstractions.js";
import type { ModelPanelContext } from "./abstractions.js";
import type { ModelWorkflowFilter } from "./abstractions.js";
import { buildModelRowVms } from "./buildModelRowVms.js";

class ModelPanelPresenterImpl implements Abstraction.Interface {
    private context: ModelPanelContext | null = null;
    private status: ModelListStatus = "loading";
    private loadError: string | null = null;
    private rows: WorkflowModelRow[] = [];
    private cursor: string | null = null;
    private hasMore = false;
    private modelsLoading = false;
    private loadingMore = false;
    private modelsFailed = false;
    private searchDraft = "";
    private search = "";
    private workflowFilter: ModelWorkflowFilter = "all";
    private selected: WorkflowModelRow | null = null;
    // Every init, dispose, search and page starts a new generation and an older response is ignored.
    private modelToken = 0;
    private modelSearchTimer: ReturnType<typeof setTimeout> | null = null;

    constructor(private listWorkflowModelsUseCase: ListWorkflowModelsUseCase.Interface) {
        makeAutoObservable<
            ModelPanelPresenterImpl,
            | "listWorkflowModelsUseCase"
            | "context"
            | "rows"
            | "selected"
            | "modelToken"
            | "modelSearchTimer"
        >(this, {
            listWorkflowModelsUseCase: false,
            context: observableRef,
            rows: observableRef,
            selected: observableRef,
            modelToken: false,
            modelSearchTimer: false
        });
    }

    get vm(): IModelPanelViewModel {
        const context = this.context;
        const selected = this.selected;
        const needle = this.search.trim();
        const noMatch =
            !this.modelsLoading && !this.modelsFailed && this.rows.length === 0 && needle !== "";

        let label = "";
        let isCms = false;
        let rows: ModelRowVm[] = [];
        if (context !== null) {
            label = context.app.panelLabel;
            isCms = context.app.appKind === "cms";
            rows = buildModelRowVms({
                rows: this.rows,
                activeModelId: selected ? selected.modelId : null,
                draftOpen: context.draft.isOpen,
                draftIsNew: context.draft.isNew,
                draftDirty: context.draft.isDirty,
                draftStepCount: context.draft.steps.length,
                actionsDisabled: context.isBusy()
            });
        }

        return {
            label,
            showSearch: isCms,
            search: this.searchDraft,
            showFilter: isCms,
            filter: this.workflowFilter,
            rows,
            loading: this.modelsLoading,
            loadingMore: this.loadingMore,
            hasMore: this.hasMore,
            emptyText: noMatch ? `No models match “${needle}”.` : null,
            error: this.modelsFailed ? MODELS_FAILURE_MESSAGE : null
        };
    }

    get listStatus(): ModelListStatus {
        return this.status;
    }

    get listError(): string | null {
        return this.loadError;
    }

    get selectedRow(): WorkflowModelRow | null {
        return this.selected;
    }

    get firstRow(): WorkflowModelRow | null {
        return this.rows[0] ?? null;
    }

    async init(context: ModelPanelContext): Promise<void> {
        this.context = context;
        await this.loadModels(false);
    }

    setSearch(search: string): void {
        this.cancelModelSearchTimer();
        this.searchDraft = search;
        if (search === this.search) {
            return;
        }
        this.modelSearchTimer = setTimeout(() => {
            this.modelSearchTimer = null;
            void this.applySearch(search);
        }, SEARCH_DEBOUNCE_MS);
    }

    setWorkflowFilter(filter: ModelWorkflowFilter): void {
        if (filter === this.workflowFilter) {
            return;
        }
        this.workflowFilter = filter;
        // A search still waiting for its debounce applies with the new filter.
        this.cancelModelSearchTimer();
        void this.applySearch(this.searchDraft);
    }

    async loadMore(): Promise<void> {
        if (!this.hasMore || this.loadingMore || this.modelsLoading || this.cursor === null) {
            return;
        }
        await this.loadModels(true);
    }

    async retry(): Promise<void> {
        await this.loadModels(false);
    }

    findRow(modelId: string): WorkflowModelRow | null {
        const row = this.rows.find(item => item.modelId === modelId);
        return row ?? null;
    }

    select(modelId: string): void {
        this.selected = this.findRow(modelId);
    }

    bindWorkflow(modelId: string, workflow: WorkflowModelRow["workflow"]): void {
        this.rows = this.rows.map(row => {
            return row.modelId === modelId ? { ...row, workflow } : row;
        });
        const selected = this.selected;
        if (selected !== null && selected.modelId === modelId) {
            this.selected = { ...selected, workflow };
        }
    }

    dispose(): void {
        this.modelToken += 1;
        this.cancelModelSearchTimer();
        this.context = null;
        this.status = "loading";
        this.loadError = null;
        this.rows = [];
        this.cursor = null;
        this.hasMore = false;
        this.modelsLoading = false;
        this.loadingMore = false;
        this.modelsFailed = false;
        this.searchDraft = "";
        this.search = "";
        this.workflowFilter = "all";
        this.selected = null;
    }

    private cancelModelSearchTimer(): void {
        if (this.modelSearchTimer !== null) {
            clearTimeout(this.modelSearchTimer);
            this.modelSearchTimer = null;
        }
    }

    private async applySearch(search: string): Promise<void> {
        this.search = search;
        await this.loadModels(false);
    }

    private async loadModels(more: boolean): Promise<void> {
        const context = this.context;
        if (context === null) {
            return;
        }
        const token = this.beginModelsLoad(more);
        const after = more ? this.cursor : null;
        const result = await this.listWorkflowModelsUseCase.execute({
            app: context.app.appKind,
            search: this.search,
            hasWorkflow: ModelPanelPresenterImpl.toHasWorkflow(this.workflowFilter),
            limit: MODEL_PAGE_SIZE,
            after
        });
        if (token !== this.modelToken) {
            return;
        }
        if (result.isFail()) {
            this.applyModelsFailure(result.error);
            return;
        }
        this.applyModelsPage(result.value, more);
    }

    private static toHasWorkflow(filter: ModelWorkflowFilter): boolean | null {
        if (filter === "with") {
            return true;
        }
        return filter === "without" ? false : null;
    }

    private beginModelsLoad(more: boolean): number {
        this.modelToken += 1;
        if (more) {
            this.loadingMore = true;
        } else {
            this.modelsLoading = true;
        }
        this.modelsFailed = false;
        return this.modelToken;
    }

    private applyModelsPage(page: WorkflowModelPage, more: boolean): void {
        this.rows = more ? [...this.rows, ...page.rows] : page.rows;
        this.cursor = page.cursor;
        this.hasMore = page.hasMoreItems;
        this.modelsLoading = false;
        this.loadingMore = false;
        if (this.status === "loading") {
            this.status = "ready";
        }
    }

    private applyModelsFailure(error: BaseError<any>): void {
        this.modelsLoading = false;
        this.loadingMore = false;
        if (this.status === "loading") {
            this.status = "failed";
            this.loadError = error.message;
            return;
        }
        this.modelsFailed = true;
    }
}

export const ModelPanelPresenter = Abstraction.createImplementation({
    implementation: ModelPanelPresenterImpl,
    dependencies: [ListWorkflowModelsUseCase]
});
