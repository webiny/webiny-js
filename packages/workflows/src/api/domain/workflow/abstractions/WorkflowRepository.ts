import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { CmsEntryMeta } from "@webiny/api-headless-cms/types/index.js";
import type { Workflow } from "../types.js";
import type { WorkflowValues } from "../types.js";
import type { WorkflowNotFoundError } from "../errors.js";
import type { WorkflowPersistenceError } from "../errors.js";

export interface WorkflowRepositoryListWhere {
    models_in?: string[];
}

export interface WorkflowRepositoryListParams {
    where?: WorkflowRepositoryListWhere;
    limit?: number;
    after?: string | null;
}

export interface WorkflowRepositoryListResult {
    items: Workflow[];
    meta: CmsEntryMeta;
}

export interface IWorkflowRepository {
    get(id: string): Promise<Result<Workflow, WorkflowNotFoundError | WorkflowPersistenceError>>;
    list(
        params: WorkflowRepositoryListParams
    ): Promise<Result<WorkflowRepositoryListResult, WorkflowPersistenceError>>;
    getBound(model: string): Promise<Result<Workflow | null, WorkflowPersistenceError>>;
    create(values: WorkflowValues): Promise<Result<Workflow, WorkflowPersistenceError>>;
    update(
        values: WorkflowValues
    ): Promise<Result<Workflow, WorkflowNotFoundError | WorkflowPersistenceError>>;
    delete(id: string): Promise<Result<void, WorkflowNotFoundError | WorkflowPersistenceError>>;
}

export const WorkflowRepository = createAbstraction<IWorkflowRepository>("WorkflowRepository");

export namespace WorkflowRepository {
    export type Interface = IWorkflowRepository;
    export type ListParams = WorkflowRepositoryListParams;
    export type ListWhere = WorkflowRepositoryListWhere;
    export type ListResult = WorkflowRepositoryListResult;
}
