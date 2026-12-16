import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ReviewListReadFilter } from "~/api/domain/review/types.js";
import type { ReviewPersistenceError } from "~/api/domain/review/errors.js";

export interface IReviewListReadFilterProvider {
    build(): Promise<Result<ReviewListReadFilter, ReviewPersistenceError>>;
}

export const ReviewListReadFilterProvider = createAbstraction<IReviewListReadFilterProvider>(
    "ReviewListReadFilterProvider"
);

export namespace ReviewListReadFilterProvider {
    export type Interface = IReviewListReadFilterProvider;
    export type Return = Promise<Result<ReviewListReadFilter, ReviewPersistenceError>>;
}
