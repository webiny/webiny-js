import { createAbstraction } from "@webiny/feature/api";
import type { ReviewTargetLinkParams } from "~/api/features/notifications/ReviewTargetLink/abstractions.js";

export interface ReviewTargetLinkServiceParams extends ReviewTargetLinkParams {
    reviewId?: string;
}

export interface IReviewTargetLinkService {
    getUrl(params: ReviewTargetLinkServiceParams): Promise<string | null>;
}

export const ReviewTargetLinkService =
    createAbstraction<IReviewTargetLinkService>("ReviewTargetLinkService");

export namespace ReviewTargetLinkService {
    export type Interface = IReviewTargetLinkService;
    export type Params = ReviewTargetLinkServiceParams;
}
