import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { FileNotAuthorizedError } from "~/domain/file/errors.js";
import type { DeleteFileUseCase } from "~/features/deleteFile/abstractions.js";

export interface BulkDeleteFilesByIdsParams {
    /** The ids of the files to delete. */
    ids: string[];
}

export interface BulkDeleteFilesByIdsItem {
    id: string;
    /** This file's outcome, with `DeleteFileUseCase`'s error union. */
    result: Result<void, DeleteFileUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One file failing never fails
 * the run: its error is in that item's `result`.
 */
export interface IBulkDeleteFilesByIdsErrors {
    notAuthorized: FileNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkDeleteFilesByIdsErrors[keyof IBulkDeleteFilesByIdsErrors];

export interface IBulkDeleteFilesByIdsUseCase {
    /**
     * Deletes every file, at most 10 at once, and returns one item per id in the order of `ids`.
     * It doesn't go through `DeleteFileUseCase`, so its decorators don't run.
     */
    execute(
        params: BulkDeleteFilesByIdsParams
    ): Promise<Result<{ items: BulkDeleteFilesByIdsItem[] }, UseCaseError>>;
}

export const BulkDeleteFilesByIdsUseCase = createAbstraction<IBulkDeleteFilesByIdsUseCase>(
    "BulkDeleteFilesByIdsUseCase"
);

export namespace BulkDeleteFilesByIdsUseCase {
    export type Interface = IBulkDeleteFilesByIdsUseCase;
    export type Params = BulkDeleteFilesByIdsParams;
    export type Item = BulkDeleteFilesByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<{ items: BulkDeleteFilesByIdsItem[] }, UseCaseError>>;
}
