import type { ReviewActionKind } from "./ReviewActionKind.js";
import type { ReviewActionDialogContext } from "./ReviewActionDialogContext.js";

export interface ReviewActionRequest {
    kind: ReviewActionKind;
    reviewId: string;
    stepId: string | null;
    context: ReviewActionDialogContext;
}
