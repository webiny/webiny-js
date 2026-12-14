import { Result } from "@webiny/feature/api";
import { createIdentifier } from "@webiny/utils";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { DeleteEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteEntry/index.js";
import { WorkflowModelProvider } from "~/api/domain/workflow/abstractions/WorkflowModelProvider.js";
import { WorkflowRepository as Abstraction } from "~/api/domain/workflow/abstractions/WorkflowRepository.js";
import { WorkflowNotFoundError, WorkflowPersistenceError } from "~/api/domain/workflow/errors.js";
import type { Workflow, WorkflowValues } from "~/api/domain/workflow/types.js";
import { WorkflowEntryMapper, type WorkflowEntryValues } from "./WorkflowEntryMapper.js";

const ENTRY_NOT_FOUND = "Cms/Entry/NotFound";
const BOUND_MAX_AGE_MS = 5_000;
const BOUND_PAGE_SIZE = 100;

interface BoundWorkflows {
    loadedOn: number;
    byModel: Map<string, Workflow>;
}

/*
 * Keeps the bound workflows (namespace to workflow) for the request: one paged list of every
 * workflow builds the map, and every binding lookup reads it. `create`, `update` and `delete`
 * clear it. A map older than 5 seconds is read again, so a long task container sees a new binding
 * within seconds. The workflow model is private, so the list does not vary by identity and one map
 * serves every identity in the request. Each tenant scope is its own container, so each tenant
 * gets its own instance. The returned workflows are shared for the request; callers must not
 * mutate them.
 */
class WorkflowRepositoryImpl implements Abstraction.Interface {
    private bound: BoundWorkflows | null = null;

    constructor(
        private modelProvider: WorkflowModelProvider.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface,
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private createEntry: CreateEntryUseCase.Interface,
        private updateEntry: UpdateEntryUseCase.Interface,
        private deleteEntry: DeleteEntryUseCase.Interface
    ) {}

    async get(
        id: string
    ): Promise<Result<Workflow, WorkflowNotFoundError | WorkflowPersistenceError>> {
        const model = await this.modelProvider.get();
        const result = await this.getEntryById.execute<WorkflowEntryValues>(
            model,
            createIdentifier({ id, version: 1 })
        );
        if (result.isFail()) {
            if (result.error.code === ENTRY_NOT_FOUND) {
                return Result.fail(new WorkflowNotFoundError({ id }));
            }
            return Result.fail(new WorkflowPersistenceError(result.error));
        }
        return Result.ok(WorkflowEntryMapper.fromEntry(result.value));
    }

    async list(
        params: Abstraction.ListParams
    ): Promise<Result<Abstraction.ListResult, WorkflowPersistenceError>> {
        // An empty `In` list throws on OpenSearch (DDB returns nothing): answer without querying.
        if (params.where?.models_in && params.where.models_in.length === 0) {
            return Result.ok({
                items: [],
                meta: { cursor: null, hasMoreItems: false, totalCount: 0 }
            });
        }
        const model = await this.modelProvider.get();
        const where: CmsEntryListWhere | undefined = params.where?.models_in?.length
            ? { values: { models_in: params.where.models_in } }
            : undefined;

        const result = await this.listLatestEntries.execute<WorkflowEntryValues>(model, {
            where,
            sort: ["createdOn_ASC"],
            limit: params.limit ?? 100,
            after: params.after ?? null
        });
        if (result.isFail()) {
            return Result.fail(new WorkflowPersistenceError(result.error));
        }

        return Result.ok({
            items: result.value.entries.map(entry => WorkflowEntryMapper.fromEntry(entry)),
            meta: result.value.meta
        });
    }

    async getBound(model: string): Promise<Result<Workflow | null, WorkflowPersistenceError>> {
        const cached = this.bound;
        if (cached && Date.now() - cached.loadedOn < BOUND_MAX_AGE_MS) {
            return Result.ok(cached.byModel.get(model) ?? null);
        }
        const loadedOn = Date.now();
        const byModel = new Map<string, Workflow>();
        let after: string | null = null;
        let hasMoreItems = true;
        while (hasMoreItems) {
            // oxlint-disable-next-line no-await-in-loop -- one query per page of workflows.
            const page = await this.list({ limit: BOUND_PAGE_SIZE, after });
            if (page.isFail()) {
                return Result.fail(page.error);
            }
            for (const workflow of page.value.items) {
                for (const bound of workflow.models) {
                    if (!byModel.has(bound)) {
                        byModel.set(bound, workflow);
                    }
                }
            }
            after = page.value.meta.cursor;
            hasMoreItems = page.value.meta.hasMoreItems;
        }
        this.bound = { loadedOn, byModel };
        return Result.ok(byModel.get(model) ?? null);
    }

    async create(values: WorkflowValues): Promise<Result<Workflow, WorkflowPersistenceError>> {
        const model = await this.modelProvider.get();
        const result = await this.createEntry.execute<WorkflowEntryValues>(model, {
            id: values.id,
            values: WorkflowEntryMapper.toValues(values)
        });
        if (result.isFail()) {
            return Result.fail(new WorkflowPersistenceError(result.error));
        }
        this.bound = null;
        return Result.ok(WorkflowEntryMapper.fromEntry(result.value));
    }

    async update(
        values: WorkflowValues
    ): Promise<Result<Workflow, WorkflowNotFoundError | WorkflowPersistenceError>> {
        const model = await this.modelProvider.get();
        const result = await this.updateEntry.execute<WorkflowEntryValues>(
            model,
            createIdentifier({ id: values.id, version: 1 }),
            { values: WorkflowEntryMapper.toValues(values) }
        );
        if (result.isFail()) {
            if (result.error.code === ENTRY_NOT_FOUND) {
                return Result.fail(new WorkflowNotFoundError({ id: values.id }));
            }
            return Result.fail(new WorkflowPersistenceError(result.error));
        }
        this.bound = null;
        return Result.ok(WorkflowEntryMapper.fromEntry(result.value));
    }

    async delete(
        id: string
    ): Promise<Result<void, WorkflowNotFoundError | WorkflowPersistenceError>> {
        const model = await this.modelProvider.get();
        const result = await this.deleteEntry.execute(model, createIdentifier({ id, version: 1 }), {
            permanently: true
        });
        if (result.isFail()) {
            if (result.error.code === ENTRY_NOT_FOUND) {
                return Result.fail(new WorkflowNotFoundError({ id }));
            }
            return Result.fail(new WorkflowPersistenceError(result.error));
        }
        this.bound = null;
        return Result.ok();
    }
}

export const WorkflowRepository = Abstraction.createImplementation({
    implementation: WorkflowRepositoryImpl,
    dependencies: [
        WorkflowModelProvider,
        GetEntryByIdUseCase,
        ListLatestEntriesUseCase,
        CreateEntryUseCase,
        UpdateEntryUseCase,
        DeleteEntryUseCase
    ]
});
