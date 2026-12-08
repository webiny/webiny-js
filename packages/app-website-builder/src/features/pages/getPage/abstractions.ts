import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageNotFoundError } from "~/domain/Page/errors.js";
import type { Page } from "~/domain/Page/Page.js";
import type { PageGatewayDto } from "./PageGatewayDto.js";

// Extension point for field selection
export interface IGetPageGraphQLFieldSelection {
    getSelection(): string[];
}

export const GetPageGraphQLFieldSelection = createAbstraction<IGetPageGraphQLFieldSelection>(
    "GetPageGraphQLFieldSelection"
);

export namespace GetPageGraphQLFieldSelection {
    export type Interface = IGetPageGraphQLFieldSelection;
}

// Use Case

export interface GetPageParams {
    id: string;
}

/**
 * The errors getting a page can fail with. An extension whose backend returns its own error code
 * adds its error class here with a module augmentation (`declare module
 * "webiny/admin/website-builder/pages" { interface IGetPageErrors { … } }`).
 */
export interface IGetPageErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IGetPageErrors[keyof IGetPageErrors];

export interface IGetPageUseCase {
    execute(params: GetPageParams): Promise<Result<Page, UseCaseError>>;
}

export const GetPageUseCase = createAbstraction<IGetPageUseCase>("WebsiteBuilder/GetPageUseCase");

export namespace GetPageUseCase {
    export type Interface = IGetPageUseCase;
    export type Params = GetPageParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Page, UseCaseError>>;
}

// Repository

export interface IGetPageRepositoryErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IGetPageRepositoryErrors[keyof IGetPageRepositoryErrors];

export interface IGetPageRepository {
    execute(id: string): Promise<Result<Page, RepositoryError>>;
}

export const GetPageRepository = createAbstraction<IGetPageRepository>(
    "WebsiteBuilder/GetPageRepository"
);

export namespace GetPageRepository {
    export type Interface = IGetPageRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Page, RepositoryError>>;
}

// Gateway

export interface IGetPageGateway {
    /**
     * Resolves with the page, or `null` when the API returned no page and no error. Throws
     * `GatewayError` on any failure.
     */
    execute(id: string): Promise<PageGatewayDto | null>;
}

export const GetPageGateway = createAbstraction<IGetPageGateway>("WebsiteBuilder/GetPageGateway");

export namespace GetPageGateway {
    export type Interface = IGetPageGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<PageGatewayDto | null>;
}
