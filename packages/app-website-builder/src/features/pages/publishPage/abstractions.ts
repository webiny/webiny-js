import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { IEventHandler } from "@webiny/app/features/eventPublisher/index.js";
import type { Page } from "~/domain/Page/Page.js";
import type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageNotFoundError } from "~/domain/Page/errors.js";
import type { PagePersistenceError } from "~/domain/Page/errors.js";
import type { PageValidationError } from "~/domain/Page/errors.js";
import type { PagePublishErrorEvent } from "./events.js";

// Use Case

export interface PublishPageParams {
    id: string;
}

/**
 * The errors publishing a page can fail with. An extension whose backend returns its own error
 * code adds its error class here with a module augmentation, so `result.error.is(code)`
 * autocompletes the code and narrows `data`:
 *
 * ```ts
 * declare module "webiny/admin/website-builder/pages" {
 *     interface IPublishPageErrors {
 *         publishValidation: PublishValidationFailedError;
 *     }
 * }
 * ```
 */
export interface IPublishPageErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    validation: PageValidationError;
    persistence: PagePersistenceError;
    domain: DomainError;
}

type UseCaseError = IPublishPageErrors[keyof IPublishPageErrors];

export interface IPublishPageUseCase {
    execute(params: PublishPageParams): Promise<Result<Page, UseCaseError>>;
}

export const PublishPageUseCase = createAbstraction<IPublishPageUseCase>(
    "WebsiteBuilder/PublishPageUseCase"
);

export namespace PublishPageUseCase {
    export type Interface = IPublishPageUseCase;
    export type Params = PublishPageParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Page, UseCaseError>>;
}

// Events

export interface PagePublishErrorEventPayload {
    /** The id of the page revision that failed to publish. */
    id: string;
    /**
     * The same error as on the failed `Result` the use case returns. Narrow it with
     * `error.is(code)`: the API's own code and `data` are kept as they are (for example
     * `PUBLISH_VALIDATION_FAILED` with `data.issues`), and the gateway's error is in `error.reason`.
     */
    error: UseCaseError;
}

/** Reacts to a single page that failed to publish. */
export const PagePublishErrorEventHandler = createAbstraction<IEventHandler<PagePublishErrorEvent>>(
    "WebsiteBuilder/PagePublishErrorEventHandler"
);

export namespace PagePublishErrorEventHandler {
    export type Interface = IEventHandler<PagePublishErrorEvent>;
    export type Event = PagePublishErrorEvent;
}

// Repository

export interface IPublishPageRepositoryErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    validation: PageValidationError;
    persistence: PagePersistenceError;
    domain: DomainError;
}

type RepositoryError = IPublishPageRepositoryErrors[keyof IPublishPageRepositoryErrors];

export interface IPublishPageRepository {
    execute(page: Page): Promise<Result<Page, RepositoryError>>;
}

export const PublishPageRepository = createAbstraction<IPublishPageRepository>(
    "WebsiteBuilder/PublishPageRepository"
);

export namespace PublishPageRepository {
    export type Interface = IPublishPageRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Page, RepositoryError>>;
}

// Gateway

export interface IPublishPageGateway {
    /**
     * Resolves with the published page, or `null` when the API returned no page and no error.
     * Throws `GatewayError` on any failure.
     */
    execute(id: string): Promise<PageGatewayDto | null>;
}

export const PublishPageGateway = createAbstraction<IPublishPageGateway>(
    "WebsiteBuilder/PublishPageGateway"
);

export namespace PublishPageGateway {
    export type Interface = IPublishPageGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<PageGatewayDto | null>;
}
