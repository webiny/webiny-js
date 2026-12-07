import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { UnpublishPageUseCase } from "~/features/pages/unpublishPage/abstractions.js";

export interface BulkUnpublishPagesByIdsParams {
    /** The ids of the page revisions to unpublish. */
    ids: string[];
}

export interface BulkUnpublishPagesByIdsItem {
    id: string;
    /** This page's outcome, with `UnpublishPageUseCase`'s error union. */
    result: Result<void, UnpublishPageUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One page failing never fails
 * the run: its error is in that item's `result`.
 */
export interface IBulkUnpublishPagesByIdsErrors {
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkUnpublishPagesByIdsErrors[keyof IBulkUnpublishPagesByIdsErrors];

export interface IBulkUnpublishPagesByIdsUseCase {
    /**
     * Unpublishes every page, at most 10 at once, and returns one item per id in the order of
     * `ids`. It doesn't go through `UnpublishPageUseCase`, so its decorators don't run.
     */
    execute(
        params: BulkUnpublishPagesByIdsParams
    ): Promise<Result<{ items: BulkUnpublishPagesByIdsItem[] }, UseCaseError>>;
}

export const BulkUnpublishPagesByIdsUseCase = createAbstraction<IBulkUnpublishPagesByIdsUseCase>(
    "WebsiteBuilder/BulkUnpublishPagesByIdsUseCase"
);

export namespace BulkUnpublishPagesByIdsUseCase {
    export type Interface = IBulkUnpublishPagesByIdsUseCase;
    export type Params = BulkUnpublishPagesByIdsParams;
    export type Item = BulkUnpublishPagesByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<{ items: BulkUnpublishPagesByIdsItem[] }, UseCaseError>>;
}
