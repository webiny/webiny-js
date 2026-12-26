import { createFeature } from "@webiny/feature/api";
import { ReviewActionGuard } from "./ReviewActionGuard/ReviewActionGuard.js";
import { AuthorizedGetReviewUseCase } from "./AuthorizedGetReview/AuthorizedGetReviewUseCase.js";
import { AuthorizedGetReviewStepRunUseCase } from "./AuthorizedGetReviewStepRun/AuthorizedGetReviewStepRunUseCase.js";
import { AuthorizedListReviewStepCandidatesUseCase } from "./AuthorizedListReviewStepCandidates/AuthorizedListReviewStepCandidatesUseCase.js";
import { AuthorizedStartReviewStepUseCase } from "./AuthorizedStartReviewStep/AuthorizedStartReviewStepUseCase.js";
import { AuthorizedTakeOverReviewStepUseCase } from "./AuthorizedTakeOverReviewStep/AuthorizedTakeOverReviewStepUseCase.js";
import { AuthorizedReassignReviewStepUseCase } from "./AuthorizedReassignReviewStep/AuthorizedReassignReviewStepUseCase.js";
import { AuthorizedRestartReviewStepUseCase } from "./AuthorizedRestartReviewStep/AuthorizedRestartReviewStepUseCase.js";
import { AuthorizedApproveReviewStepUseCase } from "./AuthorizedApproveReviewStep/AuthorizedApproveReviewStepUseCase.js";
import { AuthorizedRejectReviewStepUseCase } from "./AuthorizedRejectReviewStep/AuthorizedRejectReviewStepUseCase.js";
import { AuthorizedCancelReviewUseCase } from "./AuthorizedCancelReview/AuthorizedCancelReviewUseCase.js";

export const ReviewActionsFeature = createFeature({
    name: "Workflows/ReviewActions",
    register(container) {
        container.register(ReviewActionGuard);
        container.register(AuthorizedGetReviewUseCase);
        container.register(AuthorizedGetReviewStepRunUseCase);
        container.register(AuthorizedListReviewStepCandidatesUseCase);
        container.register(AuthorizedStartReviewStepUseCase);
        container.register(AuthorizedTakeOverReviewStepUseCase);
        container.register(AuthorizedReassignReviewStepUseCase);
        container.register(AuthorizedRestartReviewStepUseCase);
        container.register(AuthorizedApproveReviewStepUseCase);
        container.register(AuthorizedRejectReviewStepUseCase);
        container.register(AuthorizedCancelReviewUseCase);
    }
});
