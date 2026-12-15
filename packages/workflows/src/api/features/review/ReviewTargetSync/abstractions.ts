import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewData } from "~/api/domain/review/types.js";
import type { ReviewSystemWorkflow } from "~/shared/review/ReviewSystemWorkflow.js";

export interface ReviewTargetSyncParams {
    review: ReviewData;
    systemWorkflow: ReviewSystemWorkflow | null;
}

export interface IReviewTargetSync {
    canSync(model: string): boolean;
    sync(params: ReviewTargetSyncParams): Promise<Result<void, Error>>;
}

export const ReviewTargetSync = createAbstraction<IReviewTargetSync>("ReviewTargetSync");

export namespace ReviewTargetSync {
    export type Interface = IReviewTargetSync;
    export type Params = ReviewTargetSyncParams;
    export type Return = Promise<Result<void, Error>>;
}
