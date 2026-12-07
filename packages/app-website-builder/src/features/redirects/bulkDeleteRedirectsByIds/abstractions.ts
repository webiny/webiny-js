import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { RedirectNotAuthorizedError } from "~/domain/Redirect/errors.js";
import type { DeleteRedirectUseCase } from "~/features/redirects/deleteRedirect/abstractions.js";

export interface BulkDeleteRedirectsByIdsParams {
    /** The ids of the redirects to delete. */
    ids: string[];
}

export interface BulkDeleteRedirectsByIdsItem {
    id: string;
    /** This redirect's outcome, with `DeleteRedirectUseCase`'s error union. */
    result: Result<void, DeleteRedirectUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One redirect failing never
 * fails the run: its error is in that item's `result`.
 */
export interface IBulkDeleteRedirectsByIdsErrors {
    notAuthorized: RedirectNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkDeleteRedirectsByIdsErrors[keyof IBulkDeleteRedirectsByIdsErrors];

export interface IBulkDeleteRedirectsByIdsUseCase {
    /**
     * Deletes every redirect, at most 10 at once, and returns one item per id in the order of
     * `ids`. It doesn't go through `DeleteRedirectUseCase`, so its decorators don't run.
     */
    execute(
        params: BulkDeleteRedirectsByIdsParams
    ): Promise<Result<{ items: BulkDeleteRedirectsByIdsItem[] }, UseCaseError>>;
}

export const BulkDeleteRedirectsByIdsUseCase = createAbstraction<IBulkDeleteRedirectsByIdsUseCase>(
    "WebsiteBuilder/BulkDeleteRedirectsByIdsUseCase"
);

export namespace BulkDeleteRedirectsByIdsUseCase {
    export type Interface = IBulkDeleteRedirectsByIdsUseCase;
    export type Params = BulkDeleteRedirectsByIdsParams;
    export type Item = BulkDeleteRedirectsByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<{ items: BulkDeleteRedirectsByIdsItem[] }, UseCaseError>>;
}
