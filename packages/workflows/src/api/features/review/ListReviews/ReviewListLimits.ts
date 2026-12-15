import { createAbstraction } from "@webiny/feature/api";

export interface IReviewListLimits {
    pageSize: number;
    maxScan: number;
}

export const ReviewListLimits = createAbstraction<IReviewListLimits>("ReviewListLimits");

export namespace ReviewListLimits {
    export type Interface = IReviewListLimits;
}
