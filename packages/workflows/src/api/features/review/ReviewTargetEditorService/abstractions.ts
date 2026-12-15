import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewTargetEditorError } from "~/api/domain/review/errors.js";
import type { ReviewTargetContent } from "~/api/features/review/ReviewTargetEditor/abstractions.js";
import type { ReviewTargetEditorReadParams } from "~/api/features/review/ReviewTargetEditor/abstractions.js";
import type { ReviewTargetEditorUpdateParams } from "~/api/features/review/ReviewTargetEditor/abstractions.js";
import type { ReviewTargetEditorUpdateResult } from "~/api/features/review/ReviewTargetEditor/abstractions.js";

export interface IReviewTargetEditorService {
    read(
        params: ReviewTargetEditorReadParams
    ): Promise<Result<ReviewTargetContent, ReviewTargetEditorError>>;
    update(
        params: ReviewTargetEditorUpdateParams
    ): Promise<Result<ReviewTargetEditorUpdateResult, ReviewTargetEditorError>>;
}

export const ReviewTargetEditorService = createAbstraction<IReviewTargetEditorService>(
    "ReviewTargetEditorService"
);

export namespace ReviewTargetEditorService {
    export type Interface = IReviewTargetEditorService;
}
