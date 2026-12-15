import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { CmsEntryMeta } from "@webiny/api-headless-cms/types/index.js";
import type { AssignmentRecord } from "../types.js";
import type { AssignmentRecordKind } from "../types.js";
import type { AssignmentRecordValues } from "../types.js";
import type { AssignmentPersistenceError } from "../errors.js";

export interface AssignmentRepositoryListWhere {
    reviewId?: string;
    reviewId_in?: string[];
    workflowId?: string;
    workflowId_in?: string[];
    stepId?: string;
    userId?: string;
    userId_in?: string[];
    hasUser?: boolean;
    kind?: AssignmentRecordKind;
}

export interface AssignmentRepositoryListParams {
    where: AssignmentRepositoryListWhere;
    limit?: number;
    after?: string | null;
}

export interface AssignmentRepositoryListResult {
    items: AssignmentRecord[];
    meta: CmsEntryMeta;
}

export interface IAssignmentRepository {
    create(
        values: AssignmentRecordValues
    ): Promise<Result<AssignmentRecord, AssignmentPersistenceError>>;
    list(
        params: AssignmentRepositoryListParams
    ): Promise<Result<AssignmentRepositoryListResult, AssignmentPersistenceError>>;
    deleteMany(ids: string[]): Promise<Result<void, AssignmentPersistenceError>>;
}

export const AssignmentRepository =
    createAbstraction<IAssignmentRepository>("AssignmentRepository");

export namespace AssignmentRepository {
    export type Interface = IAssignmentRepository;
    export type ListParams = AssignmentRepositoryListParams;
    export type ListWhere = AssignmentRepositoryListWhere;
    export type ListResult = AssignmentRepositoryListResult;
}
