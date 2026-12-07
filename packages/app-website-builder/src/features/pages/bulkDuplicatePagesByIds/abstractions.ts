import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { Page } from "~/domain/Page/Page.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { DuplicatePageUseCase } from "~/features/pages/duplicatePage/abstractions.js";

export interface BulkDuplicatePagesByIdsParams {
    /** The ids of the page revisions to duplicate. */
    ids: string[];
}

export interface BulkDuplicatePagesByIdsItem {
    /** The id of the page that was duplicated (not of its copy). */
    id: string;
    /** The copy, or this page's error with `DuplicatePageUseCase`'s error union. */
    result: Result<Page, DuplicatePageUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One page failing never fails
 * the run: its error is in that item's `result`.
 */
export interface IBulkDuplicatePagesByIdsErrors {
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkDuplicatePagesByIdsErrors[keyof IBulkDuplicatePagesByIdsErrors];

export interface IBulkDuplicatePagesByIdsUseCase {
    /**
     * Duplicates every page, at most 10 at once, and returns one item per id in the order of
     * `ids`. It doesn't go through `DuplicatePageUseCase`, so its decorators don't run.
     */
    execute(
        params: BulkDuplicatePagesByIdsParams
    ): Promise<Result<{ items: BulkDuplicatePagesByIdsItem[] }, UseCaseError>>;
}

export const BulkDuplicatePagesByIdsUseCase = createAbstraction<IBulkDuplicatePagesByIdsUseCase>(
    "WebsiteBuilder/BulkDuplicatePagesByIdsUseCase"
);

export namespace BulkDuplicatePagesByIdsUseCase {
    export type Interface = IBulkDuplicatePagesByIdsUseCase;
    export type Params = BulkDuplicatePagesByIdsParams;
    export type Item = BulkDuplicatePagesByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<{ items: BulkDuplicatePagesByIdsItem[] }, UseCaseError>>;
}
