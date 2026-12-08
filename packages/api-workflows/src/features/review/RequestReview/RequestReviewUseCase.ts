import { Result } from "@webiny/feature/api";
import { mdbid } from "@webiny/utils";
import { GetBoundWorkflowUseCase } from "~/features/workflow/GetBoundWorkflow/index.js";
import { ReviewRepository } from "~/domain/review/abstractions/ReviewRepository.js";
import { Review } from "~/domain/review/Review.js";
import { ReviewAlreadyActiveError } from "~/domain/review/errors.js";
import { ReviewPersistenceError } from "~/domain/review/errors.js";
import { ReviewTargetNotFoundError } from "~/domain/review/errors.js";
import { ReviewWorkflowNotFoundError } from "~/domain/review/errors.js";
import { ReviewTargetLoader } from "../ReviewTargetLoader/abstractions.js";
import { ReviewStepReacher } from "../ReviewStepReacher/abstractions.js";
import { ReviewSaver } from "../ReviewSaver/abstractions.js";
import { RequestReviewUseCase as RequestReviewUseCaseAbstraction } from "./abstractions.js";

class RequestReviewUseCaseImpl implements RequestReviewUseCaseAbstraction.Interface {
    constructor(
        private getBoundWorkflow: GetBoundWorkflowUseCase.Interface,
        private reviewRepository: ReviewRepository.Interface,
        private targetLoaders: ReviewTargetLoader.Interface[],
        private stepReacher: ReviewStepReacher.Interface,
        private reviewSaver: ReviewSaver.Interface
    ) {}

    async execute(
        input: RequestReviewUseCaseAbstraction.Input
    ): RequestReviewUseCaseAbstraction.Return {
        // The same binding rule as the save block and the publish rule (D15).
        const bound = await this.getBoundWorkflow.execute({ model: input.model });
        if (bound.isFail()) {
            return Result.fail(new ReviewPersistenceError(bound.error));
        }
        const workflow = bound.value;
        if (!workflow) {
            return Result.fail(new ReviewWorkflowNotFoundError({ model: input.model }));
        }

        const active = await this.reviewRepository.getActiveByTarget({
            model: input.model,
            targetRevisionId: input.targetRevisionId
        });
        if (active.isFail()) {
            return Result.fail(active.error);
        }
        if (active.value) {
            return Result.fail(
                new ReviewAlreadyActiveError({
                    reviewId: active.value.id,
                    targetRevisionId: input.targetRevisionId
                })
            );
        }

        // Several loaders may match (e.g. a generic "cms.*" one and a specific one); the last
        // registered wins, the same rule as resolving a single registration.
        const loader = [...this.targetLoaders].reverse().find(item => item.canLoad(input.model));
        let target: ReviewTargetLoader.Target | null = null;
        if (loader) {
            try {
                target = await loader.load({
                    model: input.model,
                    targetId: input.targetId,
                    targetRevisionId: input.targetRevisionId
                });
            } catch (error) {
                // A crashing loader is an infrastructure failure, not a missing target: reporting
                // it as "not found" would hide the cause.
                return Result.fail(
                    new ReviewPersistenceError(
                        error instanceof Error ? error : new Error(String(error))
                    )
                );
            }
        }
        if (!target) {
            return Result.fail(
                new ReviewTargetNotFoundError({
                    model: input.model,
                    targetRevisionId: input.targetRevisionId
                })
            );
        }

        const now = new Date().toISOString();
        const requested = Review.request({
            id: mdbid(),
            workflow,
            model: input.model,
            targetId: input.targetId,
            targetRevisionId: input.targetRevisionId,
            title: target.title,
            requestedTitle: input.title,
            targetContext: target.context,
            picks: input.picks ?? [],
            requester: input.actor,
            now
        });
        if (requested.isFail()) {
            return Result.fail(requested.error);
        }
        const review = requested.value;

        const reached = await this.stepReacher.reach({ review, actor: input.actor, now });
        if (reached.isFail()) {
            return Result.fail(reached.error);
        }

        return this.reviewSaver.save(review);
    }
}

export const RequestReviewUseCase = RequestReviewUseCaseAbstraction.createImplementation({
    implementation: RequestReviewUseCaseImpl,
    dependencies: [
        GetBoundWorkflowUseCase,
        ReviewRepository,
        [ReviewTargetLoader, { multiple: true }],
        ReviewStepReacher,
        ReviewSaver
    ]
});
