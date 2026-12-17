import { Result } from "@webiny/feature/api";
import { DEFAULT_REVIEW_LIST_LIMIT } from "~/api/constants.js";
import { MAX_REVIEW_LIST_LIMIT } from "~/api/constants.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { ReviewValidationError } from "~/api/domain/review/errors.js";
import { ReviewListQuery } from "~/api/domain/review/ReviewListQuery.js";
import { ReviewListFilter } from "~/shared/review/ReviewListFilter.js";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewListMatchParams } from "~/api/domain/review/types.js";
import { ReviewTitleSortKey } from "~/api/features/review/shared/ReviewTitleSortKey.js";
import { ReviewListCursor } from "./ReviewListCursor.js";
import { ReviewListLimits } from "./ReviewListLimits.js";
import { ListReviewsUseCase as ListReviewsUseCaseAbstraction } from "./abstractions.js";

class ListReviewsUseCaseImpl implements ListReviewsUseCaseAbstraction.Interface {
    constructor(
        private repository: ReviewRepository.Interface,
        private limits: ReviewListLimits.Interface
    ) {}

    async execute(
        input: ListReviewsUseCaseAbstraction.Input
    ): ListReviewsUseCaseAbstraction.Return {
        const where = input.where ?? {};
        const state = where.state ?? "all";
        const sort = input.sort ?? ReviewListFilter.from(input.scope, state).defaultSort();
        let position: ReviewListCursor | null = null;
        if (input.after) {
            position = ReviewListCursor.decode(input.after);
            if (!position) {
                return Result.fail(new ReviewValidationError("The list cursor is invalid."));
            }
            if (position.sort !== sort) {
                return Result.fail(
                    new ReviewValidationError("The list cursor was made with another sort.")
                );
            }
        }
        const { readFilter } = input;
        const models = [...readFilter.models, ...readFilter.ownOnlyModels];
        const needsTeams = input.scope === "pool" || input.scope === "teamInReview";
        if (
            models.length === 0 ||
            (needsTeams && input.viewerTeamIds.length === 0) ||
            ReviewListFilter.from(input.scope, state).isEmpty()
        ) {
            return Result.ok({ items: [], meta: { cursor: null, hasMoreItems: false } });
        }

        let requestedLimit = DEFAULT_REVIEW_LIST_LIMIT;
        if (typeof input.limit === "number" && Number.isFinite(input.limit)) {
            requestedLimit = Math.floor(input.limit);
        }
        const limit = Math.min(Math.max(requestedLimit, 1), MAX_REVIEW_LIST_LIMIT);
        const match: ReviewListMatchParams = {
            scope: input.scope,
            viewerUserId: input.viewerUserId,
            viewerTeamIds: input.viewerTeamIds,
            viewerCanReassign: input.viewerCanReassign,
            models,
            where: { ...where, state }
        };
        const query = ReviewListQuery.from(match, readFilter);
        const repositoryWhere = query.where();
        if (position) {
            switch (sort) {
                case "lastChangedOn_ASC":
                    repositoryWhere.lastChangedOn_gte = position.value;
                    break;
                case "lastChangedOn_DESC":
                    repositoryWhere.lastChangedOn_lte = position.value;
                    break;
                case "title_ASC":
                    repositoryWhere.titleSortKey_gte = position.value;
                    break;
                case "title_DESC":
                    repositoryWhere.titleSortKey_lte = position.value;
                    break;
            }
            repositoryWhere.id_not_in = [...position.ids];
        }
        const byTitle = sort === "title_ASC" || sort === "title_DESC";

        const items: ReviewData[] = [];
        let examined = 0;
        let after: string | null = null;
        for (;;) {
            // oxlint-disable-next-line no-await-in-loop -- one query per page, up to the scan limit.
            const page = await this.repository.list({
                where: repositoryWhere,
                sort,
                limit: this.limits.pageSize,
                after
            });
            if (page.isFail()) {
                return Result.fail(page.error);
            }

            const rows = page.value.items;
            const rowIds = rows.map(row => row.id);
            // oxlint-disable-next-line no-await-in-loop -- one batch read per page confirms the page.
            const primary = await this.repository.getMany(rowIds);
            if (primary.isFail()) {
                return Result.fail(primary.error);
            }
            const primaryById = new Map<string, ReviewData>();
            for (const review of primary.value) {
                primaryById.set(review.id, review);
            }

            for (const row of rows) {
                if (position && (items.length >= limit || examined >= this.limits.maxScan)) {
                    return Result.ok({
                        items,
                        meta: { cursor: position.encode(), hasMoreItems: true }
                    });
                }
                examined++;
                const titleSortKey = ReviewTitleSortKey.from(row.title);
                const value = byTitle ? titleSortKey.toString() : row.lastChangedOn;
                if (position && position.value === value) {
                    position = ReviewListCursor.create(sort, value, [...position.ids, row.id]);
                } else {
                    position = ReviewListCursor.create(sort, value, [row.id]);
                }

                const review = primaryById.get(row.id);
                if (!review) {
                    continue;
                }
                if (!query.matches(review)) {
                    continue;
                }
                items.push(review);
            }

            const { meta } = page.value;
            const next = meta.hasMoreItems ? meta.cursor : null;
            if (!next || next === after) {
                return Result.ok({ items, meta: { cursor: null, hasMoreItems: false } });
            }
            after = next;
            if (position && (items.length >= limit || examined >= this.limits.maxScan)) {
                return Result.ok({
                    items,
                    meta: { cursor: position.encode(), hasMoreItems: true }
                });
            }
        }
    }
}

export const ListReviewsUseCase = ListReviewsUseCaseAbstraction.createImplementation({
    implementation: ListReviewsUseCaseImpl,
    dependencies: [ReviewRepository, ReviewListLimits]
});
