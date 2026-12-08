import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { CmsContentEntry } from "~/types.js";
import type { CmsModel } from "~/types.js";
import type { EntryNotAuthorizedError } from "~/domain/contentEntry/errors.js";
import type { PublishEntryUseCase } from "~/features/contentEntry/publishEntry/abstractions.js";

export interface BulkPublishEntriesByIdsParams {
    model: CmsModel;
    /** The revision ids of the entries to publish. */
    ids: string[];
}

export interface BulkPublishEntriesByIdsItem {
    id: string;
    /**
     * This entry's outcome. Its error union is `PublishEntryUseCase`'s, so an extension's
     * augmentation of `IPublishEntryErrors` types bulk items too.
     */
    result: Result<CmsContentEntry, PublishEntryUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One entry failing never fails
 * the run: its error is in that item's `result`. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IBulkPublishEntriesByIdsErrors {
    notAuthorized: EntryNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkPublishEntriesByIdsErrors[keyof IBulkPublishEntriesByIdsErrors];

export interface IBulkPublishEntriesByIdsUseCase {
    /**
     * Publishes every entry, at most 10 at once, and returns one item per id in the order of
     * `ids`. It doesn't go through `PublishEntryUseCase`, so its decorators don't run.
     */
    execute(
        params: BulkPublishEntriesByIdsParams
    ): Promise<Result<BulkPublishEntriesByIdsItem[], UseCaseError>>;
}

export const BulkPublishEntriesByIdsUseCase = createAbstraction<IBulkPublishEntriesByIdsUseCase>(
    "BulkPublishEntriesByIdsUseCase"
);

export namespace BulkPublishEntriesByIdsUseCase {
    export type Interface = IBulkPublishEntriesByIdsUseCase;
    export type Params = BulkPublishEntriesByIdsParams;
    export type Item = BulkPublishEntriesByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<BulkPublishEntriesByIdsItem[], UseCaseError>>;
}
