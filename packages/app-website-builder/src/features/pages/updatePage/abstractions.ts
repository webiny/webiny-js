import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Page } from "~/domain/Page/Page.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageNotFoundError } from "~/domain/Page/errors.js";
import type { PageValidationError } from "~/domain/Page/errors.js";
import type { PageDto } from "./PageDto.js";
import type { PageGqlDto } from "./PageGqlDto.js";

// Use Case

export interface UpdatePageParams {
    id: string;
    properties?: Record<string, any>;
    metadata?: Record<string, any>;
    bindings?: Record<string, any>;
    elements?: Record<string, any>;
    extensions?: Record<string, any>;
}

/**
 * The errors updating a page can fail with. An extension whose backend returns its own error code
 * adds its error class here with a module augmentation (`declare module
 * "webiny/admin/website-builder/pages" { interface IUpdatePageErrors { … } }`).
 */
export interface IUpdatePageErrors {
    notFound: PageNotFoundError;
    validation: PageValidationError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IUpdatePageErrors[keyof IUpdatePageErrors];

export interface IUpdatePageUseCase {
    execute(params: UpdatePageParams): Promise<Result<void, UseCaseError>>;
}

export const UpdatePageUseCase = createAbstraction<IUpdatePageUseCase>(
    "WebsiteBuilder/UpdatePageUseCase"
);

export namespace UpdatePageUseCase {
    export type Interface = IUpdatePageUseCase;
    export type Params = UpdatePageParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}

// Repository

export interface IUpdatePageRepositoryErrors {
    notFound: PageNotFoundError;
    validation: PageValidationError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IUpdatePageRepositoryErrors[keyof IUpdatePageRepositoryErrors];

export interface IUpdatePageRepository {
    execute(page: Page): Promise<Result<void, RepositoryError>>;
}

export const UpdatePageRepository = createAbstraction<IUpdatePageRepository>(
    "WebsiteBuilder/UpdatePageRepository"
);

export namespace UpdatePageRepository {
    export type Interface = IUpdatePageRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<void, RepositoryError>>;
}

// Gateway

export interface IUpdatePageGateway {
    /**
     * Resolves with the updated page, or `null` when the API returned no page and no error.
     * Throws `GatewayError` on any failure.
     */
    execute(page: PageDto): Promise<PageGqlDto | null>;
}

export const UpdatePageGateway = createAbstraction<IUpdatePageGateway>(
    "WebsiteBuilder/UpdatePageGateway"
);

export namespace UpdatePageGateway {
    export type Interface = IUpdatePageGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<PageGqlDto | null>;
}
