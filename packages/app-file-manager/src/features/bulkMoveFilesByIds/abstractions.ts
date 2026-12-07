import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { FileNotAuthorizedError } from "~/domain/file/errors.js";
import type { UpdateFileUseCase } from "~/features/updateFile/abstractions.js";
import type { FmFile } from "~/features/shared/types.js";

export interface BulkMoveFilesByIdsParams {
    /** The ids of the files to move. */
    ids: string[];
    /** The folder to move them to. */
    folderId: string;
}

export interface BulkMoveFilesByIdsItem {
    id: string;
    /** This file's outcome: the moved file, or the error with `UpdateFileUseCase`'s error union. */
    result: Result<FmFile, UpdateFileUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One file failing never fails
 * the run: its error is in that item's `result`.
 */
export interface IBulkMoveFilesByIdsErrors {
    notAuthorized: FileNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkMoveFilesByIdsErrors[keyof IBulkMoveFilesByIdsErrors];

export interface IBulkMoveFilesByIdsUseCase {
    /**
     * Moves every file to the folder, at most 10 at once, and returns one item per id in the order
     * of `ids`. Each move is a file update of its location. It doesn't go through
     * `UpdateFileUseCase`, so its decorators don't run.
     */
    execute(
        params: BulkMoveFilesByIdsParams
    ): Promise<Result<{ items: BulkMoveFilesByIdsItem[] }, UseCaseError>>;
}

export const BulkMoveFilesByIdsUseCase = createAbstraction<IBulkMoveFilesByIdsUseCase>(
    "BulkMoveFilesByIdsUseCase"
);

export namespace BulkMoveFilesByIdsUseCase {
    export type Interface = IBulkMoveFilesByIdsUseCase;
    export type Params = BulkMoveFilesByIdsParams;
    export type Item = BulkMoveFilesByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<{ items: BulkMoveFilesByIdsItem[] }, UseCaseError>>;
}
