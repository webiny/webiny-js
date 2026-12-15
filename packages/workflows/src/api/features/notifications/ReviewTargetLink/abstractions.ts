import { createAbstraction } from "@webiny/feature/api";

export interface ReviewTargetLinkParams {
    model: string;
    targetId: string;
    targetRevisionId: string;
}

export interface IReviewTargetLink {
    canLink(model: string): boolean;
    getPath(params: ReviewTargetLinkParams): string;
}

export const ReviewTargetLink = createAbstraction<IReviewTargetLink>("ReviewTargetLink");

export namespace ReviewTargetLink {
    export type Interface = IReviewTargetLink;
    export type Params = ReviewTargetLinkParams;
}
