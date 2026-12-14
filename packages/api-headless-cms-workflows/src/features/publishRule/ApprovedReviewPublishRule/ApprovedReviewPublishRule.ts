import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetBoundWorkflowUseCase } from "@webiny/api-workflows/features/workflow/GetBoundWorkflow/index.js";
import { GetActiveTargetReviewUseCase } from "@webiny/api-workflows/features/review/GetActiveTargetReview/index.js";
import { WorkflowsPermissions } from "@webiny/api-workflows/features/permissions/WorkflowsPermissions/index.js";
import { StepRunScope } from "@webiny/api-workflows/features/stepRun/StepRunScope/index.js";
import type { ReviewState } from "@webiny/api-workflows/domain/review/types.js";
import { ReviewPublishBlockedError } from "@webiny/api-workflows/domain/review/errors.js";
import { ForcePublishMarkers } from "~/features/publishRule/ForcePublishMarkers/index.js";
import { ScheduledPublishRun } from "~/features/publishRule/ScheduledPublishRun/index.js";
import { ApprovedReviewPublishRule as Abstraction } from "./abstractions.js";

class ApprovedReviewPublishRuleImpl implements Abstraction.Interface {
    public constructor(
        private getBoundWorkflow: GetBoundWorkflowUseCase.Interface,
        private getActiveTargetReview: GetActiveTargetReviewUseCase.Interface,
        private identityContext: IdentityContext.Interface,
        private workflowsPermissions: WorkflowsPermissions.Interface,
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

        let reviewState: ReviewState | null = null;
        if (params.newRevision !== true) {
            const review = await this.getActiveTargetReview.execute({
                model: namespace,
                targetRevisionId
            });
            if (review.isFail()) {
                return Result.fail(review.error);
            }
            reviewState = review.value?.state ?? null;
        }
        if (reviewState === "approved" || reviewState === "overridden") {
            return Result.ok();
        }

        // Force publish: immediate publish paths only (never scheduling, never a scheduled run, never a workflow step runner),
        // only inside a marker scope so the after-publish handlers see the marker, only with
        // authorization on (without it every identity reads as full access, as in background
        // tasks), and only for admin users and API keys; other identity types never qualify.
        const identity = this.identityContext.getIdentity();
        const mayForcePublish =
            params.allowForcePublish === true &&
            this.forcePublishMarkers.isOpen() &&
            !this.scheduledPublishRun.isActive() &&
            !this.stepRunScope.isActive() &&
            this.identityContext.isAuthorizationEnabled() &&
            !identity.isAnonymous() &&
            (identity.isAdmin() || identity.type === "api-key");
        if (mayForcePublish && (await this.workflowsPermissions.canForcePublish(namespace))) {
            this.forcePublishMarkers.mark({ namespace, revisionId: targetRevisionId });
            return Result.ok();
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
        WorkflowsPermissions,
        ForcePublishMarkers,
        ScheduledPublishRun,
        StepRunScope
    ]
});
