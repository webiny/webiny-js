import { StepCandidates } from "~/api/domain/routing/StepCandidates.js";
import { ReviewViewerPolicy } from "~/api/domain/review/ReviewViewerPolicy.js";
import { Result } from "@webiny/feature/api";
import { ListStepCandidatesUseCase } from "~/api/features/routing/ListStepCandidates/index.js";
import { WorkflowsNotAuthorizedError } from "~/api/domain/permissions/errors.js";
import { ReviewActionGuard } from "../ReviewActionGuard/index.js";
import { AuthorizedListReviewStepCandidatesUseCase as UseCase } from "./abstractions.js";

const ACTION = "list the step's candidates";

class AuthorizedListReviewStepCandidatesUseCaseImpl implements UseCase.Interface {
    public constructor(
        private guard: ReviewActionGuard.Interface,
        private listCandidates: ListStepCandidatesUseCase.Interface
    ) {}

    public async execute(input: UseCase.Input): UseCase.Return {
        const authorized = await this.guard.authorize({
            reviewId: input.reviewId,
            action: ACTION
        });
        if (authorized.isFail()) {
            return Result.fail(authorized.error);
        }

        const { viewer } = authorized.value;
        if (!ReviewViewerPolicy.for(viewer).canReassign()) {
            return Result.fail(new WorkflowsNotAuthorizedError({ action: ACTION }));
        }

        const candidates = await this.listCandidates.execute({
            reviewId: input.reviewId,
            stepId: input.stepId
        });
        if (candidates.isFail()) {
            return Result.fail(candidates.error);
        }
        // This path requires `reassign`, so the call never clears a reason; kept so both candidate
        // lists share one redaction rule (R120).
        return Result.ok(StepCandidates.redact(candidates.value, viewer.permissions));
    }
}

export const AuthorizedListReviewStepCandidatesUseCase = UseCase.createImplementation({
    implementation: AuthorizedListReviewStepCandidatesUseCaseImpl,
    dependencies: [ReviewActionGuard, ListStepCandidatesUseCase]
});
