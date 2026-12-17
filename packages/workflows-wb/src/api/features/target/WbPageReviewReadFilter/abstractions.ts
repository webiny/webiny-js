import { createAbstraction } from "@webiny/feature/api";
import { type Result } from "@webiny/feature/api";
import type { ReviewListReadFilter } from "@webiny/workflows/api/domain/review/types.js";
import type { ReviewPersistenceError } from "@webiny/workflows/api/domain/review/errors.js";

export interface IWbPageReviewReadFilter {
    build(): Promise<Result<ReviewListReadFilter, ReviewPersistenceError>>;
}

export const WbPageReviewReadFilter =
    createAbstraction<IWbPageReviewReadFilter>("WbPageReviewReadFilter");

export namespace WbPageReviewReadFilter {
    export type Interface = IWbPageReviewReadFilter;
    export type Return = Promise<Result<ReviewListReadFilter, ReviewPersistenceError>>;
}
