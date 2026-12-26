import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { ReviewListReadFilter } from "@webiny/workflows/api/domain/review/types.js";
import type { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";

export interface ICmsEntryReviewReadFilter {
    build(models: CmsModel[]): Promise<Result<ReviewListReadFilter, ReviewPersistenceError>>;
}

export const CmsEntryReviewReadFilter = createAbstraction<ICmsEntryReviewReadFilter>(
    "CmsEntryReviewReadFilter"
);

export namespace CmsEntryReviewReadFilter {
    export type Interface = ICmsEntryReviewReadFilter;
    export type Return = Promise<Result<ReviewListReadFilter, ReviewPersistenceError>>;
}
