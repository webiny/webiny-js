import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { MoveEntryUseCase } from "~/features/contentEntry/moveEntry/abstractions.js";

export interface BulkMoveEntriesByIdsParams {
    model: CmsModel;
    /** The revision ids of the entries to move. */
    ids: string[];
    /** The folder to move the entries to. */
    folderId: string;
}

export interface BulkMoveEntriesByIdsItem {
    id: string;
    /**
     * This entry's outcome. Its error union is `MoveEntryUseCase`'s, so an extension's
     * augmentation of `IMoveEntryErrors` types bulk items too.
     */
    result: Result<void, MoveEntryUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One entry failing never fails
 * the run: its error is in that item's `result`. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IBulkMoveEntriesByIdsErrors {
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkMoveEntriesByIdsErrors[keyof IBulkMoveEntriesByIdsErrors];

export interface IBulkMoveEntriesByIdsUseCase {
    /**
     * Moves to the folder every entry, at most 10 at once, and returns one item per id in the order of
     * `ids`. It doesn't go through `MoveEntryUseCase`, so its decorators don't run.
     */
    execute(
        params: BulkMoveEntriesByIdsParams
    ): Promise<Result<{ items: BulkMoveEntriesByIdsItem[] }, UseCaseError>>;
}

export const BulkMoveEntriesByIdsUseCase = createAbstraction<IBulkMoveEntriesByIdsUseCase>(
    "BulkMoveEntriesByIdsUseCase"
);

export namespace BulkMoveEntriesByIdsUseCase {
    export type Interface = IBulkMoveEntriesByIdsUseCase;
    export type Params = BulkMoveEntriesByIdsParams;
    export type Item = BulkMoveEntriesByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<{ items: BulkMoveEntriesByIdsItem[] }, UseCaseError>>;
}
