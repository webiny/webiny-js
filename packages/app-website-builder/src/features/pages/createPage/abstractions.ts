import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Page } from "~/domain/Page/Page.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageValidationError } from "~/domain/Page/errors.js";
import type { WbLocation } from "~/types.js";
import type { PageDto } from "./PageDto.js";
import type { PageGqlDto } from "./PageGqlDto.js";

// Use Case

export interface CreatePageParams {
    location: WbLocation;
    properties?: Record<string, any>;
    metadata?: Record<string, any>;
    bindings?: Record<string, any>;
    elements?: Record<string, any>;
    extensions?: Record<string, any>;
}

/**
 * The errors creating a page can fail with. An extension whose backend returns its own error code
 * adds its error class here with a module augmentation (`declare module
 * "webiny/admin/website-builder/pages" { interface ICreatePageErrors { … } }`).
 */
export interface ICreatePageErrors {
    validation: PageValidationError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ICreatePageErrors[keyof ICreatePageErrors];

export interface ICreatePageUseCase {
    execute(params: CreatePageParams): Promise<Result<Page, UseCaseError>>;
}

export const CreatePageUseCase = createAbstraction<ICreatePageUseCase>(
    "WebsiteBuilder/CreatePageUseCase"
);

export namespace CreatePageUseCase {
    export type Interface = ICreatePageUseCase;
    export type Params = CreatePageParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Page, UseCaseError>>;
}

// Repository

export interface ICreatePageRepositoryErrors {
    validation: PageValidationError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = ICreatePageRepositoryErrors[keyof ICreatePageRepositoryErrors];

export interface ICreatePageRepository {
    execute(page: Page): Promise<Result<Page, RepositoryError>>;
}

export const CreatePageRepository = createAbstraction<ICreatePageRepository>(
    "WebsiteBuilder/CreatePageRepository"
);

export namespace CreatePageRepository {
    export type Interface = ICreatePageRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Page, RepositoryError>>;
}

// Gateway

export interface ICreatePageGateway {
    /**
     * Resolves with the created page. Throws `GatewayError` on any failure, including an answer
     * with no page.
     */
    execute(pageDto: PageDto): Promise<PageGqlDto>;
}

export const CreatePageGateway = createAbstraction<ICreatePageGateway>(
    "WebsiteBuilder/CreatePageGateway"
);

export namespace CreatePageGateway {
    export type Interface = ICreatePageGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<PageGqlDto>;
}
