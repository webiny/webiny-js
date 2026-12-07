import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { Page } from "~/domain/Page/Page.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PublishPageUseCase } from "~/features/pages/publishPage/abstractions.js";

export interface BulkPublishPagesByIdsParams {
    /** The ids of the page revisions to publish. */
    ids: string[];
}

export interface BulkPublishPagesByIdsItem {
    id: string;
    /**
     * This page's outcome. Its error union is `PublishPageUseCase`'s, so an extension's
     * augmentation of `IPublishPageErrors` types bulk items too.
     */
    result: Result<Page, PublishPageUseCase.Error>;
}

/**
 * The errors the whole run can fail with, when it can't run at all. One page failing never fails
 * the run: its error is in that item's `result`. An extension adds its own error class here with a
 * module augmentation.
 */
export interface IBulkPublishPagesByIdsErrors {
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IBulkPublishPagesByIdsErrors[keyof IBulkPublishPagesByIdsErrors];

export interface IBulkPublishPagesByIdsUseCase {
    /**
     * Publishes every page, at most 10 at once, and returns one item per id in the order of `ids`.
     * It doesn't go through `PublishPageUseCase`, so its decorators don't run and no
     * `PageAfterPublishFailedEvent` is published.
     */
    execute(
        params: BulkPublishPagesByIdsParams
    ): Promise<Result<{ items: BulkPublishPagesByIdsItem[] }, UseCaseError>>;
}

export const BulkPublishPagesByIdsUseCase = createAbstraction<IBulkPublishPagesByIdsUseCase>(
    "WebsiteBuilder/BulkPublishPagesByIdsUseCase"
);

export namespace BulkPublishPagesByIdsUseCase {
    export type Interface = IBulkPublishPagesByIdsUseCase;
    export type Params = BulkPublishPagesByIdsParams;
    export type Item = BulkPublishPagesByIdsItem;
    export type Error = UseCaseError;
    export type Return = Promise<Result<{ items: BulkPublishPagesByIdsItem[] }, UseCaseError>>;
}
