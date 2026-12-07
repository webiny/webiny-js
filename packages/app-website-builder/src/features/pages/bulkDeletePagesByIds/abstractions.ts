import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { DeletePageUseCase } from "~/features/pages/deletePage/abstractions.js";

export interface BulkDeletePagesByIdsParams {
    /** The ids of the pages to delete. */
    ids: string[];
    /** `false` moves the pages to the trash bin, `true` deletes them for good. */
    permanently: boolean;
}

export interface BulkDeletePagesByIdsItem {
    id: string;
    /**
     * This page's outcome, with `DeletePageUseCase`'s error union. It fails with
     * `PageActionCancelledError` when a decorator left the page as it was (for example the
     * workflows review warning was dismissed).
     */
    result: Result<void, DeletePageUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One page failing never fails
 * the run: its error is in that item's `result`.
 */
export interface IBulkDeletePagesByIdsErrors {
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkDeletePagesByIdsErrors[keyof IBulkDeletePagesByIdsErrors];

export interface IBulkDeletePagesByIdsUseCase {
    /**
     * Deletes every page, at most 10 at once, and returns one item per id in the order of `ids`.
     * It doesn't go through `DeletePageUseCase`, so its decorators don't run.
     */
    execute(
        params: BulkDeletePagesByIdsParams
    ): Promise<Result<{ items: BulkDeletePagesByIdsItem[] }, UseCaseError>>;
}

export const BulkDeletePagesByIdsUseCase = createAbstraction<IBulkDeletePagesByIdsUseCase>(
    "WebsiteBuilder/BulkDeletePagesByIdsUseCase"
);

export namespace BulkDeletePagesByIdsUseCase {
    export type Interface = IBulkDeletePagesByIdsUseCase;
    export type Params = BulkDeletePagesByIdsParams;
    export type Item = BulkDeletePagesByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<{ items: BulkDeletePagesByIdsItem[] }, UseCaseError>>;
}
