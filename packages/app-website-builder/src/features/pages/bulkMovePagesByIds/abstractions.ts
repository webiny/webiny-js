import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { MovePageUseCase } from "~/features/pages/movePage/abstractions.js";

export interface BulkMovePagesByIdsParams {
    /** The ids of the pages to move. */
    ids: string[];
    /** The folder every page moves to. */
    folderId: string;
}

export interface BulkMovePagesByIdsItem {
    id: string;
    /** This page's outcome, with `MovePageUseCase`'s error union. */
    result: Result<void, MovePageUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One page failing never fails
 * the run: its error is in that item's `result`.
 */
export interface IBulkMovePagesByIdsErrors {
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkMovePagesByIdsErrors[keyof IBulkMovePagesByIdsErrors];

export interface IBulkMovePagesByIdsUseCase {
    /**
     * Moves every page to the folder, at most 10 at once, and returns one item per id in the order
     * of `ids`. It doesn't go through `MovePageUseCase`, so its decorators don't run.
     */
    execute(
        params: BulkMovePagesByIdsParams
    ): Promise<Result<{ items: BulkMovePagesByIdsItem[] }, UseCaseError>>;
}

export const BulkMovePagesByIdsUseCase = createAbstraction<IBulkMovePagesByIdsUseCase>(
    "WebsiteBuilder/BulkMovePagesByIdsUseCase"
);

export namespace BulkMovePagesByIdsUseCase {
    export type Interface = IBulkMovePagesByIdsUseCase;
    export type Params = BulkMovePagesByIdsParams;
    export type Item = BulkMovePagesByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<{ items: BulkMovePagesByIdsItem[] }, UseCaseError>>;
}
