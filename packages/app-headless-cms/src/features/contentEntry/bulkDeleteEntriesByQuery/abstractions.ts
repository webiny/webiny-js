import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryValidationError } from "~/domain/contentEntry/errors.js";

export interface BulkDeleteEntriesByQueryParams {
    model: CmsModel;
    /** The entries to act on, as the list query's `where`. */
    where?: Record<string, unknown>;
    /** A full-text search the entries must also match. */
    search?: string;
}

export interface BulkDeleteEntriesByQueryValue {
    /** The id of the background task that runs the action. */
    taskId: string;
}

/**
 * The errors starting the background task can fail with. An extension adds its own error class
 * here with a module augmentation.
 */
export interface IBulkDeleteEntriesByQueryErrors {
    validation: EntryValidationError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkDeleteEntriesByQueryErrors[keyof IBulkDeleteEntriesByQueryErrors];

export interface IBulkDeleteEntriesByQueryUseCase {
    /**
     * Starts a background task on the API that moves every entry that matches to the trash bin `where` and
     * `search`, and returns the task's id. It reports no result per entry: the task runs after
     * this returns.
     */
    execute(
        params: BulkDeleteEntriesByQueryParams
    ): Promise<Result<BulkDeleteEntriesByQueryValue, UseCaseError>>;
}

export const BulkDeleteEntriesByQueryUseCase = createAbstraction<IBulkDeleteEntriesByQueryUseCase>(
    "BulkDeleteEntriesByQueryUseCase"
);

export namespace BulkDeleteEntriesByQueryUseCase {
    export type Interface = IBulkDeleteEntriesByQueryUseCase;
    export type Params = BulkDeleteEntriesByQueryParams;
    export type Value = BulkDeleteEntriesByQueryValue;
    export type Error = UseCaseError;
    export type Return = Promise<Result<BulkDeleteEntriesByQueryValue, UseCaseError>>;
}
