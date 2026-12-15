import { Result } from "@webiny/feature/api";
import { createIdentifier } from "@webiny/utils";
import { parseIdentifier } from "@webiny/utils";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types/index.js";
import type { CmsEntryListWhereValues } from "@webiny/api-headless-cms/types/index.js";
import { CreateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/CreateEntry/index.js";
import { DeleteMultipleEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/DeleteMultipleEntries/index.js";
import { UpdateEntryUseCase } from "@webiny/api-headless-cms/features/contentEntry/UpdateEntry/index.js";
import { GetEntryByIdUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntryById/index.js";
import { GetEntriesByIdsUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetEntriesByIds/index.js";
import { ListLatestEntriesUseCase } from "@webiny/api-headless-cms/features/contentEntry/ListEntries/index.js";
import { GetUniqueFieldValuesUseCase } from "@webiny/api-headless-cms/features/contentEntry/GetUniqueFieldValues/index.js";
import { ReviewModelProvider } from "~/api/domain/review/abstractions/ReviewModelProvider.js";
import { ReviewRepository as ReviewRepositoryAbstraction } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { ReviewNotFoundError } from "~/api/domain/review/errors.js";
import { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewListReadFilter } from "~/api/domain/review/types.js";
import { ReviewEntryMapper } from "./ReviewEntryMapper.js";
import { type ReviewEntryValues } from "./ReviewEntryMapper.js";
import type { ReviewListSort } from "~/shared/review/ReviewListSort.js";

const ENTRY_NOT_FOUND = "Cms/Entry/NotFound";

const REPOSITORY_SORT: Record<ReviewListSort, `${string}_ASC` | `${string}_DESC`> = {
    lastChangedOn_ASC: "values_lastChangedOn_ASC",
    lastChangedOn_DESC: "values_lastChangedOn_DESC",
    title_ASC: "values_titleSortKey_ASC",
    title_DESC: "values_titleSortKey_DESC"
};

const ACTIVE_BY_TARGET_LIMIT = 10;
const COUNT_PAGE_SIZE = 100;
const DELETE_MULTIPLE_LIMIT = 50;
const TARGET_IDS_PER_QUERY = 100;

type ReviewEntryListPage = Awaited<ListLatestEntriesUseCase.Return<ReviewEntryValues>>;

type ConfirmedReviewFilter = (review: ReviewData) => boolean;

const applyReadFilter = (where: CmsEntryListWhere, read: ReviewListReadFilter): void => {
    const values: CmsEntryListWhereValues = where.values ?? {};
    where.values = values;
    const ownOnlyModels = read.ownOnlyModels.filter(model => !read.models.includes(model));
    const targetContext: CmsEntryListWhereValues = {};

    if (read.models.length > 0 && ownOnlyModels.length > 0) {
        where.OR = [
            { values: { model_in: [...read.models] } },
            {
                values: {
                    model_in: ownOnlyModels,
                    targetContext: { author: { id: read.authorId } }
                }
            }
        ];
    } else if (read.models.length > 0) {
        values.model_in = [...read.models];
    } else {
        values.model_in = ownOnlyModels;
        targetContext.author = { id: read.authorId };
    }

    if (read.deniedFolderIds.length > 0) {
        targetContext.folder = { id_not_in: [...read.deniedFolderIds] };
    }
    if (Object.keys(targetContext).length > 0) {
        values.targetContext = targetContext;
    }
};

// Listed hits can be stale on OpenSearch, so each is confirmed with a primary-storage read.
class ReviewRepositoryImpl implements ReviewRepositoryAbstraction.Interface {
    constructor(
        private modelProvider: ReviewModelProvider.Interface,
        private getEntryById: GetEntryByIdUseCase.Interface,
        private getEntriesByIds: GetEntriesByIdsUseCase.Interface,
        private listLatestEntries: ListLatestEntriesUseCase.Interface,
        private createEntry: CreateEntryUseCase.Interface,
        private updateEntry: UpdateEntryUseCase.Interface,
        private deleteMultipleEntries: DeleteMultipleEntriesUseCase.Interface,
        private getUniqueFieldValues: GetUniqueFieldValuesUseCase.Interface
    ) {}

    async get(
        id: string
    ): Promise<Result<ReviewData, ReviewNotFoundError | ReviewPersistenceError>> {
        const model = await this.modelProvider.get();
        const result = await this.getEntryById.execute<ReviewEntryValues>(
            model,
            createIdentifier({ id, version: 1 })
        );
        if (result.isFail()) {
            if (result.error.code === ENTRY_NOT_FOUND) {
                return Result.fail(new ReviewNotFoundError({ id }));
            }
            return Result.fail(new ReviewPersistenceError(result.error));
        }
        return Result.ok(ReviewEntryMapper.fromEntry(result.value));
    }

    async getMany(ids: string[]): Promise<Result<ReviewData[], ReviewPersistenceError>> {
        const uniqueIds = [...new Set(ids)];
        if (uniqueIds.length === 0) {
            return Result.ok([]);
        }
        const model = await this.modelProvider.get();
        const revisionIds = uniqueIds.map(id => createIdentifier({ id, version: 1 }));
        const result = await this.getEntriesByIds.execute<ReviewEntryValues>(model, revisionIds);
        if (result.isFail()) {
            return Result.fail(new ReviewPersistenceError(result.error));
        }

        const byId = new Map<string, ReviewData>();
        for (const entry of result.value) {
            const review = ReviewEntryMapper.fromEntry(entry);
            byId.set(review.id, review);
        }
        const reviews: ReviewData[] = [];
        for (const id of uniqueIds) {
            const review = byId.get(id);
            if (review) {
                reviews.push(review);
            }
        }
        return Result.ok(reviews);
    }

    async getActiveByTarget(
        params: ReviewRepositoryAbstraction.ActiveByTargetParams
    ): Promise<Result<ReviewData | null, ReviewPersistenceError>> {
        const model = await this.modelProvider.get();
        const result = await this.listLatestEntries.execute<ReviewEntryValues>(model, {
            where: {
                values: {
                    model: params.model,
                    targetRevisionId: params.targetRevisionId,
                    isActive: true
                }
            },
            sort: ["createdOn_DESC"],
            limit: ACTIVE_BY_TARGET_LIMIT
        });
        if (result.isFail()) {
            return Result.fail(new ReviewPersistenceError(result.error));
        }

        const listedIds = result.value.entries.map(entry => parseIdentifier(entry.id).id);
        const primary = await this.getMany(listedIds);
        if (primary.isFail()) {
            return Result.fail(primary.error);
        }
        const active = primary.value.find(review => {
            return (
                review.isActive &&
                review.model === params.model &&
                review.targetRevisionId === params.targetRevisionId
            );
        });
        return Result.ok(active ?? null);
    }

    async listReviewedModels(): Promise<Result<string[], ReviewPersistenceError>> {
        const model = await this.modelProvider.get();
        const result = await this.getUniqueFieldValues.execute(model, {
            where: { latest: true, values: { isActive: true } },
            fieldId: "model"
        });
        if (result.isFail()) {
            return Result.fail(new ReviewPersistenceError(result.error));
        }
        const models = result.value.map(item => item.value).filter(Boolean);
        return Result.ok(models);
    }

    async listInProgressByWorkflow(
        workflowId: string
    ): Promise<Result<ReviewData[], ReviewPersistenceError>> {
        return this.listConfirmed({ workflowId, state: "inProgress" }, review => {
            return review.workflowId === workflowId && review.state === "inProgress";
        });
    }

    async listInReviewByOwners(
        ownerIds: string[]
    ): Promise<Result<ReviewData[], ReviewPersistenceError>> {
        if (ownerIds.length === 0) {
            return Result.ok([]);
        }
        const model = await this.modelProvider.get();
        const reviews: ReviewData[] = [];
        let after: string | null = null;
        do {
            const result: ReviewEntryListPage =
                // oxlint-disable-next-line no-await-in-loop -- one query per page of the owners' reviews.
                await this.listLatestEntries.execute<ReviewEntryValues>(model, {
                    where: {
                        values: {
                            currentOwnerId_in: [...ownerIds],
                            currentStepState: "inReview",
                            isActive: true
                        }
                    },
                    sort: ["createdOn_ASC"],
                    limit: COUNT_PAGE_SIZE,
                    after
                });
            if (result.isFail()) {
                return Result.fail(new ReviewPersistenceError(result.error));
            }

            for (const entry of result.value.entries) {
                const review = ReviewEntryMapper.fromEntry(entry);
                if (
                    review.isActive &&
                    review.currentStepState === "inReview" &&
                    review.currentOwnerId !== null &&
                    ownerIds.includes(review.currentOwnerId)
                ) {
                    reviews.push(review);
                }
            }

            const { meta } = result.value;
            after = meta.hasMoreItems ? meta.cursor : null;
        } while (after);

        return Result.ok(reviews);
    }

    async listByTarget(
        params: ReviewRepositoryAbstraction.ByTargetParams
    ): Promise<Result<ReviewData[], ReviewPersistenceError>> {
        const values: CmsEntryListWhereValues = {
            model: params.model,
            targetId: params.targetId
        };
        if (params.targetRevisionId) {
            values.targetRevisionId = params.targetRevisionId;
        }
        if (params.state) {
            values.state = params.state;
        }
        return this.listConfirmed(values, review => {
            return (
                review.model === params.model &&
                review.targetId === params.targetId &&
                (!params.targetRevisionId || review.targetRevisionId === params.targetRevisionId) &&
                (!params.state || review.state === params.state)
            );
        });
    }

    async listByTargets(
        params: ReviewRepositoryAbstraction.ByTargetsParams
    ): Promise<Result<ReviewData[], ReviewPersistenceError>> {
        const targetIds = [...new Set(params.targetIds)];
        const reviews: ReviewData[] = [];
        for (const chunk of ReviewRepositoryImpl.chunk(targetIds, TARGET_IDS_PER_QUERY)) {
            const values: CmsEntryListWhereValues = {
                model: params.model,
                targetId_in: chunk
            };
            if (params.state) {
                values.state = params.state;
            }
            // oxlint-disable-next-line no-await-in-loop -- one query per chunk of target ids.
            const listed = await this.listConfirmed(values, review => {
                return (
                    review.model === params.model &&
                    chunk.includes(review.targetId) &&
                    (!params.state || review.state === params.state)
                );
            });
            if (listed.isFail()) {
                return Result.fail(listed.error);
            }
            reviews.push(...listed.value);
        }
        return Result.ok(reviews);
    }

    private async listConfirmed(
        values: CmsEntryListWhereValues,
        keep: ConfirmedReviewFilter
    ): Promise<Result<ReviewData[], ReviewPersistenceError>> {
        const model = await this.modelProvider.get();
        const reviews: ReviewData[] = [];
        let after: string | null = null;
        do {
            const result: ReviewEntryListPage =
                // oxlint-disable-next-line no-await-in-loop -- one query per page.
                await this.listLatestEntries.execute<ReviewEntryValues>(model, {
                    where: { values },
                    sort: ["createdOn_ASC"],
                    limit: COUNT_PAGE_SIZE,
                    after
                });
            if (result.isFail()) {
                return Result.fail(new ReviewPersistenceError(result.error));
            }

            const listedIds = result.value.entries.map(entry => parseIdentifier(entry.id).id);
            // oxlint-disable-next-line no-await-in-loop -- one batch read per page confirms the page.
            const primary = await this.getMany(listedIds);
            if (primary.isFail()) {
                return Result.fail(primary.error);
            }
            reviews.push(...primary.value.filter(keep));

            const { meta } = result.value;
            after = meta.hasMoreItems ? meta.cursor : null;
        } while (after);

        return Result.ok(reviews);
    }

    async list(
        params: ReviewRepositoryAbstraction.ListParams
    ): Promise<Result<ReviewRepositoryAbstraction.ListResult, ReviewPersistenceError>> {
        const { where } = params;
        const emptyIn =
            (where.read.models.length === 0 && where.read.ownOnlyModels.length === 0) ||
            where.currentCandidateTeamIds_in?.length === 0 ||
            where.currentStepType_in?.length === 0;
        if (emptyIn) {
            return Result.ok({
                items: [],
                meta: { cursor: null, hasMoreItems: false, totalCount: 0 }
            });
        }

        const model = await this.modelProvider.get();
        const values: CmsEntryListWhereValues = {};
        if (where.isActive !== undefined) {
            values.isActive = where.isActive;
        }
        if (where.state !== undefined) {
            values.state = where.state;
        }
        if (where.currentStepState !== undefined) {
            values.currentStepState = where.currentStepState;
        }
        if (where.currentStepState_not !== undefined) {
            values.currentStepState_not = where.currentStepState_not;
        }
        if (where.currentOwnerId !== undefined) {
            values.currentOwnerId = where.currentOwnerId;
        }
        if (where.currentOwnerId_not !== undefined) {
            values.currentOwnerId_not = where.currentOwnerId_not;
        }
        if (where.currentCandidateTeamIds_in !== undefined) {
            values.currentCandidateTeamIds_in = [...where.currentCandidateTeamIds_in];
        }
        if (where.currentStepType_in !== undefined) {
            values.currentStepType_in = [...where.currentStepType_in];
        }
        if (where.title_contains !== undefined) {
            values.title_contains = where.title_contains;
        }
        if (where.lastChangedOn_gte !== undefined) {
            values.lastChangedOn_gte = where.lastChangedOn_gte;
        }
        if (where.lastChangedOn_lte !== undefined) {
            values.lastChangedOn_lte = where.lastChangedOn_lte;
        }
        if (where.titleSortKey_gte !== undefined) {
            values.titleSortKey_gte = where.titleSortKey_gte;
        }
        if (where.titleSortKey_lte !== undefined) {
            values.titleSortKey_lte = where.titleSortKey_lte;
        }
        const requester: CmsEntryListWhereValues = {};
        if (where.requesterId !== undefined) {
            requester.id = where.requesterId;
        }
        if (where.requesterId_not !== undefined) {
            requester.id_not = where.requesterId_not;
        }
        if (Object.keys(requester).length > 0) {
            values.requester = requester;
        }

        if (where.stepOwnerId !== undefined) {
            values.steps = { owner: { id: where.stepOwnerId } };
        }

        const listWhere: CmsEntryListWhere = { values };
        const and: CmsEntryListWhere[] = [];
        if (where.hasCurrentOwner) {
            and.push({ values: { currentOwnerId_not: null } });
        }
        if (where.involvedUser) {
            const { userId, teamIds } = where.involvedUser;
            const involved: CmsEntryListWhere[] = [
                { values: { requester: { id: userId } } },
                { values: { steps: { owner: { id: userId } } } }
            ];
            if (teamIds.length > 0) {
                involved.push({ values: { currentCandidateTeamIds_in: [...teamIds] } });
            }
            and.push({ OR: involved });
        }
        if (and.length > 0) {
            listWhere.AND = and;
        }
        applyReadFilter(listWhere, where.read);
        if (where.id_not_in?.length) {
            listWhere.entryId_not_in = [...where.id_not_in];
        }

        const result = await this.listLatestEntries.execute<ReviewEntryValues>(model, {
            where: listWhere,
            sort: [REPOSITORY_SORT[params.sort]],
            limit: params.limit,
            after: params.after ?? null
        });
        if (result.isFail()) {
            return Result.fail(new ReviewPersistenceError(result.error));
        }
        return Result.ok({
            items: result.value.entries.map(entry => ReviewEntryMapper.fromEntry(entry)),
            meta: result.value.meta
        });
    }

    async create(review: ReviewData): Promise<Result<ReviewData, ReviewPersistenceError>> {
        const model = await this.modelProvider.get();
        const created = await this.createEntry.execute<ReviewEntryValues>(model, {
            id: review.id,
            createdOn: review.createdOn,
            values: ReviewEntryMapper.toValues(review)
        });
        if (created.isFail()) {
            return Result.fail(new ReviewPersistenceError(created.error));
        }
        return Result.ok(ReviewEntryMapper.fromEntry(created.value));
    }

    async update(
        review: ReviewData
    ): Promise<Result<ReviewData, ReviewNotFoundError | ReviewPersistenceError>> {
        const model = await this.modelProvider.get();
        const id = createIdentifier({ id: review.id, version: 1 });
        const updated = await this.updateEntry.execute<ReviewEntryValues>(model, id, {
            values: ReviewEntryMapper.toValues(review)
        });
        if (updated.isFail()) {
            if (updated.error.code === ENTRY_NOT_FOUND) {
                return Result.fail(new ReviewNotFoundError({ id: review.id }));
            }
            return Result.fail(new ReviewPersistenceError(updated.error));
        }
        return Result.ok(ReviewEntryMapper.fromEntry(updated.value));
    }

    async deleteMany(ids: string[]): Promise<Result<void, ReviewPersistenceError>> {
        const uniqueIds = [...new Set(ids)];
        if (uniqueIds.length === 0) {
            return Result.ok();
        }
        const model = await this.modelProvider.get();
        for (const chunk of ReviewRepositoryImpl.chunk(uniqueIds, DELETE_MULTIPLE_LIMIT)) {
            // oxlint-disable-next-line no-await-in-loop -- one delete-multiple call per chunk of the CMS limit.
            const result = await this.deleteMultipleEntries.execute(model, { entries: chunk });
            if (result.isFail()) {
                return Result.fail(new ReviewPersistenceError(result.error));
            }
        }
        return Result.ok();
    }

    private static chunk<T>(items: T[], size: number): T[][] {
        const chunks: T[][] = [];
        for (let index = 0; index < items.length; index += size) {
            chunks.push(items.slice(index, index + size));
        }
        return chunks;
    }
}

export const ReviewRepository = ReviewRepositoryAbstraction.createImplementation({
    implementation: ReviewRepositoryImpl,
    dependencies: [
        ReviewModelProvider,
        GetEntryByIdUseCase,
        GetEntriesByIdsUseCase,
        ListLatestEntriesUseCase,
        CreateEntryUseCase,
        UpdateEntryUseCase,
        DeleteMultipleEntriesUseCase,
        GetUniqueFieldValuesUseCase
    ]
});
