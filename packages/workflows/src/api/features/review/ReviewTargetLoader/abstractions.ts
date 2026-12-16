import { createAbstraction } from "@webiny/feature/api";
import type { TargetContext } from "~/api/domain/review/types.js";

export interface ReviewTargetLoadParams {
    model: string;
    targetId: string;
    targetRevisionId: string;
}

export interface ReviewTarget {
    title: string;
    context: TargetContext;
}

export interface IReviewTargetLoader {
    canLoad(model: string): boolean;
    load(params: ReviewTargetLoadParams): Promise<ReviewTarget | null>;
}

export const ReviewTargetLoader = createAbstraction<IReviewTargetLoader>("ReviewTargetLoader");

export namespace ReviewTargetLoader {
    export type Interface = IReviewTargetLoader;
    export type LoadParams = ReviewTargetLoadParams;
    export type Target = ReviewTarget;
}
