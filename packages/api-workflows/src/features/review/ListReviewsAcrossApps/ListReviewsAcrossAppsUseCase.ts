import { Result } from "@webiny/feature/api";
import { ReviewPersistenceError } from "~/domain/review/errors.js";
import { getReviewViewerFlags } from "~/domain/review/getReviewViewerFlags.js";
import { canReassignByPermission } from "~/domain/review/canReassignByPermission.js";
import type { ReviewListReadFilter } from "~/domain/review/types.js";
import { CurrentReviewViewer } from "~/features/identity/CurrentReviewViewer/index.js";
import { ListReviewsUseCase } from "~/features/review/ListReviews/index.js";
import { ReviewListReadFilterProvider } from "~/features/review/ReviewListReadFilterProvider/index.js";
import { ListReviewsAcrossAppsUseCase as UseCase } from "./abstractions.js";

class ListReviewsAcrossAppsUseCaseImpl implements UseCase.Interface {
    public constructor(
        private viewer: CurrentReviewViewer.Interface,
        private listReviews: ListReviewsUseCase.Interface,
        private readFilterProviders: ReviewListReadFilterProvider.Interface[]
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        // A failed team or permission load is a persistence error, never a rejection (R87).
        let viewer: Awaited<CurrentReviewViewer.Return>;
        try {
            viewer = await this.viewer.get();
        } catch (error) {
            return Result.fail(
                new ReviewPersistenceError(
                    error instanceof Error ? error : new Error(String(error))
                )
            );
        }
        if (viewer.isFail()) {
            return Result.fail(viewer.error);
        }
        const reviewViewer = viewer.value;

        // Every app's read access, as its own review list applies it (C1): permissions and folder
        // rules only. The apps' namespaces differ, so the merged filter keeps each app's rule.
        const readable: ReviewListReadFilter = {
            models: [],
            ownOnlyModels: [],
            authorId: reviewViewer.actor.id,
            deniedFolderIds: []
        };
        const filters = await Promise.all(
            this.readFilterProviders.map(provider => provider.build())
        );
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

        const listed = await this.listReviews.execute({
            scope: input.scope,
            viewerUserId: reviewViewer.actor.id,
            viewerTeamIds: reviewViewer.teamIds,
            viewerCanReassign: canReassignByPermission(reviewViewer),
            readFilter: readable,
            where: input.where,
            sort: input.sort,
            limit: input.limit,
            after: input.after
        });
        if (listed.isFail()) {
            return Result.fail(listed.error);
        }

        // Every row passed the read filter, so the flags apply as they are (A43).
        return Result.ok({
            items: listed.value.items.map(review => {
                return { review, flags: getReviewViewerFlags(review, reviewViewer) };
            }),
            meta: listed.value.meta
        });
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
