import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { CmsEntryMeta } from "@webiny/api-headless-cms/types/index.js";
import type { ReviewData } from "../types.js";
import type { ReviewListReadFilter } from "../types.js";
import type { ReviewNotFoundError } from "../errors.js";
import type { ReviewPersistenceError } from "../errors.js";
import type { ReviewListSort } from "~/shared/review/ReviewListSort.js";
import type { ReviewState } from "~/shared/review/ReviewState.js";
import type { StepState } from "~/shared/review/StepState.js";

export interface ReviewRepositoryActiveByTargetParams {
    model: string;
    targetRevisionId: string;
}

export interface ReviewRepositoryByTargetParams {
    model: string;
    targetId: string;
    targetRevisionId?: string;
    state?: ReviewState;
}

export interface ReviewRepositoryByTargetsParams {
    model: string;
    targetIds: string[];
    state?: ReviewState;
}

export interface ReviewRepositoryListInvolvedUser {
    userId: string;
    teamIds: string[];
}

export interface ReviewRepositoryListWhere {
    read: ReviewListReadFilter;
    isActive?: boolean;
    state?: ReviewState;
    currentStepState?: StepState;
    currentStepState_not?: StepState;
    currentOwnerId?: string;
    currentOwnerId_not?: string;
    hasCurrentOwner?: true;
    currentCandidateTeamIds_in?: string[];
    currentStepType_in?: string[];
    requesterId?: string;
    requesterId_not?: string;
    stepOwnerId?: string;
    involvedUser?: ReviewRepositoryListInvolvedUser;
    title_contains?: string;
    lastChangedOn_gte?: string;
    lastChangedOn_lte?: string;
    titleSortKey_gte?: string;
    titleSortKey_lte?: string;
    id_not_in?: string[];
}

export interface ReviewRepositoryListParams {
    where: ReviewRepositoryListWhere;
    sort: ReviewListSort;
    limit: number;
    after?: string | null;
}

export interface ReviewRepositoryListResult {
    items: ReviewData[];
    meta: CmsEntryMeta;
}

export interface IReviewRepository {
    get(id: string): Promise<Result<ReviewData, ReviewNotFoundError | ReviewPersistenceError>>;
    getMany(ids: string[]): Promise<Result<ReviewData[], ReviewPersistenceError>>;
    getActiveByTarget(
        params: ReviewRepositoryActiveByTargetParams
    ): Promise<Result<ReviewData | null, ReviewPersistenceError>>;
    listReviewedModels(): Promise<Result<string[], ReviewPersistenceError>>;
    listInProgressByWorkflow(
        workflowId: string
    ): Promise<Result<ReviewData[], ReviewPersistenceError>>;
    listInReviewByOwners(ownerIds: string[]): Promise<Result<ReviewData[], ReviewPersistenceError>>;
    listByTarget(
        params: ReviewRepositoryByTargetParams
    ): Promise<Result<ReviewData[], ReviewPersistenceError>>;
    listByTargets(
        params: ReviewRepositoryByTargetsParams
    ): Promise<Result<ReviewData[], ReviewPersistenceError>>;
    list(
        params: ReviewRepositoryListParams
    ): Promise<Result<ReviewRepositoryListResult, ReviewPersistenceError>>;
    create(review: ReviewData): Promise<Result<ReviewData, ReviewPersistenceError>>;
    update(
        review: ReviewData
    ): Promise<Result<ReviewData, ReviewNotFoundError | ReviewPersistenceError>>;
    deleteMany(ids: string[]): Promise<Result<void, ReviewPersistenceError>>;
}

export const ReviewRepository = createAbstraction<IReviewRepository>("ReviewRepository");

export namespace ReviewRepository {
    export type Interface = IReviewRepository;
    export type ActiveByTargetParams = ReviewRepositoryActiveByTargetParams;
    export type ByTargetParams = ReviewRepositoryByTargetParams;
    export type ByTargetsParams = ReviewRepositoryByTargetsParams;
    export type ListWhere = ReviewRepositoryListWhere;
    export type ListInvolvedUser = ReviewRepositoryListInvolvedUser;
    export type ListParams = ReviewRepositoryListParams;
    export type ListResult = ReviewRepositoryListResult;
}
