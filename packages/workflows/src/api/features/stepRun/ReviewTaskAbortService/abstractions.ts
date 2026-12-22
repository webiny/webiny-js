import { createAbstraction } from "@webiny/feature/api";

export interface ReviewTaskAbortParams {
    taskIds: string[];
    message: string;
}

export interface IReviewTaskAbortService {
    abort(params: ReviewTaskAbortParams): Promise<void>;
}

export const ReviewTaskAbortService =
    createAbstraction<IReviewTaskAbortService>("ReviewTaskAbortService");

export namespace ReviewTaskAbortService {
    export type Interface = IReviewTaskAbortService;
    export type Params = ReviewTaskAbortParams;
}
