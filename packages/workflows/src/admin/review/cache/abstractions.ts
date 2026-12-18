import { createAbstraction } from "@webiny/feature/admin";
import type { IReviewCacheWriter } from "./IReviewCacheWriter.js";

export const ReviewCacheWriter = createAbstraction<IReviewCacheWriter>(
    "Workflows/ReviewCacheWriter"
);

export namespace ReviewCacheWriter {
    export type Interface = IReviewCacheWriter;
}
