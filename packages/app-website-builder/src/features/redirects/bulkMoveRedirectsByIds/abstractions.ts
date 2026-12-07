import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { RedirectNotAuthorizedError } from "~/domain/Redirect/errors.js";
import type { MoveRedirectUseCase } from "~/features/redirects/moveRedirect/abstractions.js";

export interface BulkMoveRedirectsByIdsParams {
    /** The ids of the redirects to move. */
    ids: string[];
    /** The folder to move them to. */
    folderId: string;
}

export interface BulkMoveRedirectsByIdsItem {
    id: string;
    /** This redirect's outcome, with `MoveRedirectUseCase`'s error union. */
    result: Result<void, MoveRedirectUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One redirect failing never
 * fails the run: its error is in that item's `result`.
 */
export interface IBulkMoveRedirectsByIdsErrors {
    notAuthorized: RedirectNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkMoveRedirectsByIdsErrors[keyof IBulkMoveRedirectsByIdsErrors];

export interface IBulkMoveRedirectsByIdsUseCase {
    /**
     * Moves every redirect to the folder, at most 10 at once, and returns one item per id in the
     * order of `ids`. It doesn't go through `MoveRedirectUseCase`, so its decorators don't run.
     */
    execute(
        params: BulkMoveRedirectsByIdsParams
    ): Promise<Result<{ items: BulkMoveRedirectsByIdsItem[] }, UseCaseError>>;
}

export const BulkMoveRedirectsByIdsUseCase = createAbstraction<IBulkMoveRedirectsByIdsUseCase>(
    "WebsiteBuilder/BulkMoveRedirectsByIdsUseCase"
);

export namespace BulkMoveRedirectsByIdsUseCase {
    export type Interface = IBulkMoveRedirectsByIdsUseCase;
    export type Params = BulkMoveRedirectsByIdsParams;
    export type Item = BulkMoveRedirectsByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<{ items: BulkMoveRedirectsByIdsItem[] }, UseCaseError>>;
}
