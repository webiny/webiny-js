import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetBoundWorkflowUseCase } from "@webiny/api-workflows/features/workflow/GetBoundWorkflow/index.js";
import { GetActiveTargetReviewUseCase } from "@webiny/api-workflows/features/review/GetActiveTargetReview/index.js";
import { PublishingOverridePolicy } from "@webiny/api-workflows/features/settings/PublishingOverridePolicy/index.js";
import { StepRunScope } from "@webiny/api-workflows/features/stepRun/StepRunScope/index.js";
import { ReviewPublishBlockedError } from "@webiny/api-workflows/domain/review/errors.js";
import { ForcePublishMarkers } from "~/features/publishRule/ForcePublishMarkers/index.js";
import { ScheduledPublishRun } from "~/features/publishRule/ScheduledPublishRun/index.js";
import { ApprovedReviewPublishRule as Abstraction } from "./abstractions.js";

class ApprovedReviewPublishRuleImpl implements Abstraction.Interface {
    public constructor(
        private getBoundWorkflow: GetBoundWorkflowUseCase.Interface,
        private getActiveTargetReview: GetActiveTargetReviewUseCase.Interface,
        private identityContext: IdentityContext.Interface,
        private publishingOverridePolicy: PublishingOverridePolicy.Interface,
        private forcePublishMarkers: ForcePublishMarkers.Interface,
        private scheduledPublishRun: ScheduledPublishRun.Interface,
        private stepRunScope: StepRunScope.Interface
    ) {}

    public async check(params: Abstraction.Params): Abstraction.Return {
        const { namespace, targetRevisionId } = params;

        const bound = await this.getBoundWorkflow.execute({ model: namespace });
        if (bound.isFail()) {
            return Result.fail(bound.error);
        }
        if (!bound.value) {
            return Result.ok();
        }

        const review = await this.getActiveTargetReview.execute({
            model: namespace,
            targetRevisionId
        });
        if (review.isFail()) {
            return Result.fail(review.error);
        }
        const reviewState = review.value?.state ?? null;
        if (reviewState === "approved" || reviewState === "overridden") {
            return Result.ok();
        }

        // Force publish: immediate publish paths only (never scheduling, never a scheduled run, never a workflow step runner),
        // only inside a marker scope so the after-publish handlers see the marker, and only for
        // admin users; API keys and other identity types never match, even if an id collides.
        const identity = this.identityContext.getIdentity();
        const mayForcePublish =
            params.allowForcePublish === true &&
            this.forcePublishMarkers.isOpen() &&
            !this.scheduledPublishRun.isActive() &&
            !this.stepRunScope.isActive() &&
            !identity.isAnonymous() &&
            identity.isAdmin();
        if (mayForcePublish) {
            const listed = await this.publishingOverridePolicy.canForcePublish({
                namespace,
                userId: identity.id
            });
            if (listed.isFail()) {
                return Result.fail(listed.error);
            }
            if (listed.value) {
                this.forcePublishMarkers.mark({ namespace, revisionId: targetRevisionId });
                return Result.ok();
            }
        }

        return Result.fail(
            new ReviewPublishBlockedError({
                model: namespace,
                targetRevisionId,
                workflowId: bound.value.id,
                reviewState
            })
        );
    }
}

export const ApprovedReviewPublishRule = Abstraction.createImplementation({
    implementation: ApprovedReviewPublishRuleImpl,
    dependencies: [
        GetBoundWorkflowUseCase,
        GetActiveTargetReviewUseCase,
        IdentityContext,
        PublishingOverridePolicy,
        ForcePublishMarkers,
        ScheduledPublishRun,
        StepRunScope
    ]
});
