import { ReviewViewerPolicy } from "~/api/domain/review/ReviewViewerPolicy.js";
import { Result } from "@webiny/feature/api";
import { ReviewPersistenceError } from "~/api/domain/review/errors.js";
import type { ReviewListReadFilter } from "~/api/domain/review/types.js";
import { CurrentReviewViewer } from "~/api/features/identity/CurrentReviewViewer/index.js";
import { ListReviewsUseCase } from "~/api/features/review/ListReviews/index.js";
import { ReviewListReadFilterProvider } from "~/api/features/review/ReviewListReadFilterProvider/index.js";
import { ListReviewsAcrossAppsUseCase as UseCase } from "./abstractions.js";

class ListReviewsAcrossAppsUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private listReviews: ListReviewsUseCase.Interface,
        private readFilterProviders: ReviewListReadFilterProvider.Interface[]
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        let viewer: Awaited<CurrentReviewViewer.Return>;
        try {
            viewer = await this.viewer.get();
        } catch (error) {
            const persistenceError = new ReviewPersistenceError(error);
            return Result.fail(persistenceError);
        }
        if (viewer.isFail()) {
            return Result.fail(viewer.error);
        }
        const reviewViewer = viewer.value;

        const readable: ReviewListReadFilter = {
            models: [],
            ownOnlyModels: [],
            authorId: reviewViewer.actor.id,
            deniedFolderIds: []
        };
        const builds = this.readFilterProviders.map(provider => provider.build());
        const filters = await Promise.all(builds);
        for (const filter of filters) {
            if (filter.isFail()) {
                return Result.fail(filter.error);
            }
            readable.models.push(...filter.value.models);
            readable.ownOnlyModels.push(...filter.value.ownOnlyModels);
            readable.deniedFolderIds.push(...filter.value.deniedFolderIds);
        }
        if (readable.models.length === 0 && readable.ownOnlyModels.length === 0) {
            return Result.ok({ items: [], meta: { cursor: null, hasMoreItems: false } });
        }

        const viewerCanReassign = ReviewViewerPolicy.for(reviewViewer).canReassign();
        const listed = await this.listReviews.execute({
            scope: input.scope,
            viewerUserId: reviewViewer.actor.id,
            viewerTeamIds: reviewViewer.teamIds,
            viewerCanReassign,
            readFilter: readable,
            where: input.where,
            sort: input.sort,
            limit: input.limit,
            after: input.after
        });
        if (listed.isFail()) {
            return Result.fail(listed.error);
        }

        const items = listed.value.items.map(review => {
            return {
                review,
                flags: ReviewViewerPolicy.for(reviewViewer).flagsFor(review, reviewViewer.teamIds)
            };
        });
        return Result.ok({ items, meta: listed.value.meta });
    }
}

export const ListReviewsAcrossAppsUseCase = UseCase.createImplementation({
    implementation: ListReviewsAcrossAppsUseCaseImpl,
    dependencies: [
        CurrentReviewViewer,
        ListReviewsUseCase,
        [ReviewListReadFilterProvider, { multiple: true }]
    ]
});
