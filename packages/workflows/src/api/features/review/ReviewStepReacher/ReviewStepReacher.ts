import { ReviewActor } from "~/api/domain/review/ReviewActor.js";
import { Result } from "@webiny/feature/api";
import { StepTypeRegistryService } from "~/api/features/stepTypes/StepTypeRegistryService/index.js";
import { ReviewStepReacher as ReviewStepReacherAbstraction } from "./abstractions.js";

class ReviewStepReacherImpl implements ReviewStepReacherAbstraction.Interface {
    constructor(private stepTypes: StepTypeRegistryService.Interface) {}

    async reach(
        params: ReviewStepReacherAbstraction.Params
    ): Promise<Result<void, ReviewStepReacherAbstraction.Error>> {
        const step = params.review.getStepToReach();
        if (!step) {
            return Result.ok();
        }

        const stepType = this.stepTypes.get(step.type);
        if (!stepType) {
            const reached = params.review.reachRun({
                actor: params.actor,
                owner: ReviewActor.automationFor(params.review.toData().createdBy),
                taskId: null,
                now: params.now
            });
            if (reached.isFail()) {
                return Result.fail(reached.error);
            }
            const failed = params.review.fail({
                stepId: step.id,
                reason: `The step type "${step.type}" is not available.`,
                now: params.now
            });
            if (failed.isFail()) {
                return Result.fail(failed.error);
            }
            return Result.ok();
        }

        return stepType.reach({
            review: params.review,
            step,
            actor: params.actor,
            now: params.now
        });
    }
}

export const ReviewStepReacher = ReviewStepReacherAbstraction.createImplementation({
    implementation: ReviewStepReacherImpl,
    dependencies: [StepTypeRegistryService]
});
