import { ReviewStepConfigReader } from "~/api/domain/workflow/ReviewStepConfigReader.js";
import { RoutingMembersQuery } from "~/api/domain/routing/RoutingMembersQuery.js";
import { Result } from "@webiny/feature/api";
import { Review } from "~/api/domain/review/Review.js";
import { ReviewValidationError } from "~/api/domain/review/errors.js";
import { ReviewRepository } from "~/api/domain/review/abstractions/ReviewRepository.js";
import { WorkflowRepository } from "~/api/domain/workflow/abstractions/WorkflowRepository.js";
import { RoutingDependencyError } from "~/api/domain/routing/errors.js";
import { ROUTING_SKIP_REASONS } from "~/api/domain/routing/reasons.js";
import type { RoutingMember } from "~/api/domain/routing/types.js";
import type { RoutingMembersParams } from "~/api/domain/routing/types.js";
import type { StepCandidate } from "~/api/domain/routing/types.js";
import { RoutingEvaluatorService } from "~/api/features/routing/RoutingEvaluatorService/index.js";
import { ListStepCandidatesUseCase as UseCase } from "./abstractions.js";
import { REVIEW_STEP_TYPE } from "~/shared/workflow/stepTypes.js";

const toStepCandidate = (member: RoutingMember, stepTeamIds: string[]): StepCandidate => {
    const teamIds = stepTeamIds.filter(teamId => member.teamIds.includes(teamId));
    if (member.exclusion) {
        return {
            id: member.id,
            displayName: member.displayName,
            teamIds,
            excluded: true,
            excludedReason: member.exclusion.reason || ROUTING_SKIP_REASONS.excluded
        };
    }
    return {
        id: member.id,
        displayName: member.displayName,
        teamIds,
        excluded: !member.canRead,
        excludedReason: member.canRead ? null : ROUTING_SKIP_REASONS.cannotRead
    };
};

class ListStepCandidatesUseCaseImpl implements UseCase.Interface {
    constructor(
        private workflowRepository: WorkflowRepository.Interface,
        private reviewRepository: ReviewRepository.Interface,
        private routing: RoutingEvaluatorService.Interface
    ) {}

    async execute(input: UseCase.Input): UseCase.Return {
        const now = new Date();
        let params: RoutingMembersParams;

        if ("reviewId" in input) {
            const loaded = await this.reviewRepository.get(input.reviewId);
            if (loaded.isFail()) {
                return Result.fail(loaded.error);
            }
            const review = loaded.value;
            const step = review.steps.find(item => item.id === input.stepId);
            if (!step) {
                return Result.fail(
                    new ReviewValidationError(
                        `Step "${input.stepId}" does not exist in this review.`
                    )
                );
            }
            const allowed = Review.fromData(review).checkReassign({ stepId: input.stepId });
            if (allowed.isFail()) {
                return Result.fail(allowed.error);
            }
            params = RoutingMembersQuery.forStep({ review, step, now });
        } else {
            const loaded = await this.workflowRepository.get(input.workflowId);
            if (loaded.isFail()) {
                return Result.fail(loaded.error);
            }
            const workflow = loaded.value;
            if (!workflow.models.includes(input.model)) {
                return Result.fail(
                    new ReviewValidationError(
                        `The workflow "${workflow.name}" is not bound to the model "${input.model}".`
                    )
                );
            }
            const step = workflow.steps.find(item => item.id === input.stepId);
            if (!step) {
                return Result.fail(
                    new ReviewValidationError(
                        `Step "${input.stepId}" does not exist in workflow "${workflow.name}".`
                    )
                );
            }
            const config =
                step.type === REVIEW_STEP_TYPE ? ReviewStepConfigReader.parse(step.config) : null;
            if (!config) {
                return Result.fail(
                    new ReviewValidationError(`Step "${step.title}" is not a review step.`)
                );
            }
            if (!ReviewStepConfigReader.allowsReviewerPick(step)) {
                return Result.fail(
                    new ReviewValidationError(
                        `Step "${step.title}" does not allow picking a reviewer.`
                    )
                );
            }
            params = {
                teamIds: [...config.teams],
                requesterId: input.requesterId,
                model: input.model,
                read: {
                    type: "target",
                    targetId: input.targetId,
                    targetRevisionId: input.targetRevisionId
                },
                now
            };
        }

        let listed: Result<RoutingMember[], RoutingDependencyError>;
        try {
            listed = await this.routing.listMembers(params);
        } catch (error) {
            return Result.fail(new RoutingDependencyError(error));
        }
        if (listed.isFail()) {
            return Result.fail(listed.error);
        }

        return Result.ok(
            listed.value
                .map(member => toStepCandidate(member, params.teamIds))
                .sort((a, b) => {
                    return a.displayName.localeCompare(b.displayName) || a.id.localeCompare(b.id);
                })
        );
    }
}

export const ListStepCandidatesUseCase = UseCase.createImplementation({
    implementation: ListStepCandidatesUseCaseImpl,
    dependencies: [WorkflowRepository, ReviewRepository, RoutingEvaluatorService]
});
