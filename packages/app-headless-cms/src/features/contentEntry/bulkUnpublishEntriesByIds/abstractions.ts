import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { UnpublishEntryUseCase } from "~/features/contentEntry/unpublishEntry/abstractions.js";

export interface BulkUnpublishEntriesByIdsParams {
    model: CmsModel;
    /** The revision ids of the entries to unpublish. */
    ids: string[];
}

export interface BulkUnpublishEntriesByIdsItem {
    id: string;
    /**
     * This entry's outcome. Its error union is `UnpublishEntryUseCase`'s, so an extension's
     * augmentation of `IUnpublishEntryErrors` types bulk items too.
     */
    result: Result<CmsContentEntry, UnpublishEntryUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One entry failing never fails
 * the run: its error is in that item's `result`. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IBulkUnpublishEntriesByIdsErrors {
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkUnpublishEntriesByIdsErrors[keyof IBulkUnpublishEntriesByIdsErrors];

export interface IBulkUnpublishEntriesByIdsUseCase {
    /**
     * Unpublishes every entry, at most 10 at once, and returns one item per id in the order of
     * `ids`. It doesn't go through `UnpublishEntryUseCase`, so its decorators don't run.
     */
    execute(
        params: BulkUnpublishEntriesByIdsParams
    ): Promise<Result<BulkUnpublishEntriesByIdsItem[], UseCaseError>>;
}

export const BulkUnpublishEntriesByIdsUseCase =
    createAbstraction<IBulkUnpublishEntriesByIdsUseCase>("BulkUnpublishEntriesByIdsUseCase");

export namespace BulkUnpublishEntriesByIdsUseCase {
    export type Interface = IBulkUnpublishEntriesByIdsUseCase;
    export type Params = BulkUnpublishEntriesByIdsParams;
    export type Item = BulkUnpublishEntriesByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<BulkUnpublishEntriesByIdsItem[], UseCaseError>>;
}
