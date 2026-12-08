import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { EntryValidationError } from "~/domain/contentEntry/errors.js";

export interface BulkUnpublishEntriesByQueryParams {
    model: CmsModel;
    /** The entries to act on, as the list query's `where`. */
    where?: Record<string, unknown>;
    /** A full-text search the entries must also match. */
    search?: string;
}

export interface BulkUnpublishEntriesByQueryValue {
    /** The id of the background task that runs the action. */
    taskId: string;
}

/**
 * The errors starting the background task can fail with. An extension adds its own error class
 * here with a module augmentation.
 */
export interface IBulkUnpublishEntriesByQueryErrors {
    validation: EntryValidationError;
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkUnpublishEntriesByQueryErrors[keyof IBulkUnpublishEntriesByQueryErrors];

export interface IBulkUnpublishEntriesByQueryUseCase {
    /**
     * Starts a background task on the API that unpublishes every entry that matches `where` and
     * `search`, and returns the task's id. It reports no result per entry: the task runs after
     * this returns.
     */
    execute(
        params: BulkUnpublishEntriesByQueryParams
    ): Promise<Result<BulkUnpublishEntriesByQueryValue, UseCaseError>>;
}

export const BulkUnpublishEntriesByQueryUseCase =
    createAbstraction<IBulkUnpublishEntriesByQueryUseCase>("BulkUnpublishEntriesByQueryUseCase");

export namespace BulkUnpublishEntriesByQueryUseCase {
    export type Interface = IBulkUnpublishEntriesByQueryUseCase;
    export type Params = BulkUnpublishEntriesByQueryParams;
    export type Value = BulkUnpublishEntriesByQueryValue;
    export type Error = UseCaseError;
    export type Return = Promise<Result<BulkUnpublishEntriesByQueryValue, UseCaseError>>;
}
