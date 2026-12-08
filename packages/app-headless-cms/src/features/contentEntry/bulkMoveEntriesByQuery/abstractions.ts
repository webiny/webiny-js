import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryValidationError } from "~/domain/contentEntry/errors.js";

export interface BulkMoveEntriesByQueryParams {
    model: CmsModel;
    /** The entries to act on, as the list query's `where`. */
    where?: Record<string, unknown>;
    /** A full-text search the entries must also match. */
    search?: string;
    /** The folder to move the entries to. */
    folderId: string;
}

export interface BulkMoveEntriesByQueryValue {
    /** The id of the background task that runs the action. */
    taskId: string;
}

/**
 * The errors starting the background task can fail with. An extension adds its own error class
 * here with a module augmentation.
 */
export interface IBulkMoveEntriesByQueryErrors {
    validation: EntryValidationError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkMoveEntriesByQueryErrors[keyof IBulkMoveEntriesByQueryErrors];

export interface IBulkMoveEntriesByQueryUseCase {
    /**
     * Starts a background task on the API that moves every entry that matches, and isn't in that folder yet, to the folder `where` and
     * `search`, and returns the task's id. It reports no result per entry: the task runs after
     * this returns.
     */
    execute(
        params: BulkMoveEntriesByQueryParams
    ): Promise<Result<BulkMoveEntriesByQueryValue, UseCaseError>>;
}

export const BulkMoveEntriesByQueryUseCase = createAbstraction<IBulkMoveEntriesByQueryUseCase>(
    "BulkMoveEntriesByQueryUseCase"
);

export namespace BulkMoveEntriesByQueryUseCase {
    export type Interface = IBulkMoveEntriesByQueryUseCase;
    export type Params = BulkMoveEntriesByQueryParams;
    export type Value = BulkMoveEntriesByQueryValue;
    export type Error = UseCaseError;
    export type Return = Promise<Result<BulkMoveEntriesByQueryValue, UseCaseError>>;
}
