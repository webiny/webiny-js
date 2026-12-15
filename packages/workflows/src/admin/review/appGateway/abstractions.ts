import { createAbstraction } from "@webiny/feature/admin";
import type { IReviewAppGateway } from "./IReviewAppGateway.js";

export const ReviewAppGateway = createAbstraction<IReviewAppGateway>("Workflows/ReviewAppGateway");

export namespace ReviewAppGateway {
    export type Interface = IReviewAppGateway;
}
