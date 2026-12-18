import { createAbstraction } from "@webiny/feature/admin";
import type { IReviewContentAdapter } from "./IReviewContentAdapter.js";

export const ReviewContentAdapter = createAbstraction<IReviewContentAdapter>(
    "Workflows/ReviewContentAdapter"
);

export namespace ReviewContentAdapter {
    export type Interface = IReviewContentAdapter;
}
