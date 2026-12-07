import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { DeleteEntryUseCase } from "~/features/contentEntry/deleteEntry/abstractions.js";

export interface BulkDeleteEntriesByIdsParams {
    model: CmsModel;
    /** The ids of the entries to move to the trash bin: entry ids, or revision ids. */
    ids: string[];
}

export interface BulkDeleteEntriesByIdsItem {
    id: string;
    /**
     * This entry's outcome, with `DeleteEntryUseCase`'s error union. It fails with
     * `EntryActionCancelledError` when a decorator left the entry as it was (for example the
     * workflows review warning was dismissed).
     */
    result: Result<void, DeleteEntryUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One entry failing never fails
 * the run: its error is in that item's `result`. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IBulkDeleteEntriesByIdsErrors {
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkDeleteEntriesByIdsErrors[keyof IBulkDeleteEntriesByIdsErrors];

export interface IBulkDeleteEntriesByIdsUseCase {
    /**
     * Moves to the trash bin every entry, at most 10 at once, and returns one item per id in the order of
     * `ids`. It doesn't go through `DeleteEntryUseCase`, so its decorators don't run.
     */
    execute(
        params: BulkDeleteEntriesByIdsParams
    ): Promise<Result<{ items: BulkDeleteEntriesByIdsItem[] }, UseCaseError>>;
}

export const BulkDeleteEntriesByIdsUseCase = createAbstraction<IBulkDeleteEntriesByIdsUseCase>(
    "BulkDeleteEntriesByIdsUseCase"
);

export namespace BulkDeleteEntriesByIdsUseCase {
    export type Interface = IBulkDeleteEntriesByIdsUseCase;
    export type Params = BulkDeleteEntriesByIdsParams;
    export type Item = BulkDeleteEntriesByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<{ items: BulkDeleteEntriesByIdsItem[] }, UseCaseError>>;
}
