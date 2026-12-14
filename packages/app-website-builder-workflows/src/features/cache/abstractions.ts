import { createAbstraction } from "@webiny/feature/admin";
import type { IReviewCacheWriter } from "@webiny/workflows/admin/review/cache/IReviewCacheWriter.js";

export const WbReviewPageCacheWriter = createAbstraction<IReviewCacheWriter>(
    "WebsiteBuilder/Workflows/ReviewCacheWriter"
);

export namespace WbReviewPageCacheWriter {
    export type Interface = IReviewCacheWriter;
}
