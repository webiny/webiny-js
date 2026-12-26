import { ReviewStepConfigReader } from "~/api/domain/workflow/ReviewStepConfigReader.js";
import { RoutingResolution } from "~/api/domain/routing/RoutingResolution.js";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { ROUTING_FAILED_REASON } from "~/api/domain/routing/reasons.js";
import { RoutingEvaluatorService } from "~/api/features/routing/RoutingEvaluatorService/abstractions.js";
import { StepAssignmentResolver } from "./abstractions.js";
import { PersistenceError } from "~/api/domain/PersistenceError.js";

class RoutingStepAssignmentResolverImpl implements StepAssignmentResolver.Interface {
    public constructor(
        private evaluator: RoutingEvaluatorService.Interface,
        private logger: Logger.Interface
    ) {}

    public async resolve(
        params: StepAssignmentResolver.Params
    ): Promise<StepAssignmentResolver.Resolution> {
        const config = ReviewStepConfigReader.parse(params.step.config);
        if (!config) {
            return {
                owner: null,
                candidateTeamIds: [],
                assignment: { source: "pool" },
                records: [
                    {
                        kind: "outcome",
                        userId: null,
                        source: "pool",
                        ruleId: null,
                        by: null,
                        reason: null
                    }
                ]
            };
        }

        try {
            const evaluated = await this.evaluator.evaluate({
                config,
                model: params.review.model,
                workflowId: params.review.workflowId,
                reviewId: params.review.id,
                stepId: params.step.id,
                requesterId: params.review.createdBy.id,
                pickedUserId: params.step.pickedUserId,
                folder: params.review.targetContext.folder,
                read: {
                    type: "target",
                    targetId: params.review.targetId,
                    targetRevisionId: params.review.targetRevisionId
                },
                now: params.now
            });
            if (evaluated.isFail()) {
                this.logger.error(
                    {
                        err: PersistenceError.sourceOf(evaluated.error),
                        reviewId: params.review.id,
                        stepId: params.step.id
                    },
                    ROUTING_FAILED_REASON
                );
                return RoutingResolution.failed(
                    evaluated.error.decided ?? {
                        candidateTeamIds: config.teams,
                        ruleId: null,
                        skips: []
                    }
                );
            }
            return RoutingResolution.from(evaluated.value);
        } catch (error) {
            this.logger.error(
                { err: error, reviewId: params.review.id, stepId: params.step.id },
                ROUTING_FAILED_REASON
            );
            return RoutingResolution.failed({
                candidateTeamIds: config.teams,
                ruleId: null,
                skips: []
            });
        }
    }
}

export const RoutingStepAssignmentResolver = StepAssignmentResolver.createImplementation({
    implementation: RoutingStepAssignmentResolverImpl,
    dependencies: [RoutingEvaluatorService, Logger]
});
