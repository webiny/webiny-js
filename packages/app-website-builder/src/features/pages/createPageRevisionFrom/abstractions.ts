import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Page } from "~/domain/Page/Page.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { PageNotFoundError } from "~/domain/Page/errors.js";
import type { PageGatewayDto } from "~/features/pages/getPage/PageGatewayDto.js";

// Use Case

export interface CreatePageRevisionFromParams {
    id: string;
}

export interface ICreatePageRevisionFromErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = ICreatePageRevisionFromErrors[keyof ICreatePageRevisionFromErrors];

export interface ICreatePageRevisionFromUseCase {
    execute(params: CreatePageRevisionFromParams): Promise<Result<Page, UseCaseError>>;
}

export const CreatePageRevisionFromUseCase = createAbstraction<ICreatePageRevisionFromUseCase>(
    "WebsiteBuilder/CreatePageRevisionFromUseCase"
);

export namespace CreatePageRevisionFromUseCase {
    export type Interface = ICreatePageRevisionFromUseCase;
    export type Params = CreatePageRevisionFromParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<Page, UseCaseError>>;
}

// Repository

export interface ICreatePageRevisionFromRepositoryErrors {
    notFound: PageNotFoundError;
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError =
    ICreatePageRevisionFromRepositoryErrors[keyof ICreatePageRevisionFromRepositoryErrors];

export interface ICreatePageRevisionFromRepository {
    execute(page: Page): Promise<Result<Page, RepositoryError>>;
}

export const CreatePageRevisionFromRepository =
    createAbstraction<ICreatePageRevisionFromRepository>(
        "WebsiteBuilder/CreatePageRevisionFromRepository"
    );

export namespace CreatePageRevisionFromRepository {
    export type Interface = ICreatePageRevisionFromRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<Page, RepositoryError>>;
}

// Gateway

export interface ICreatePageRevisionFromGateway {
    /**
     * Resolves with the new revision, or `null` when the API returned no page and no error.
     * Throws `GatewayError` on any failure.
     */
    execute(id: string): Promise<PageGatewayDto | null>;
}

export const CreatePageRevisionFromGateway = createAbstraction<ICreatePageRevisionFromGateway>(
    "WebsiteBuilder/CreatePageRevisionFromGateway"
);

export namespace CreatePageRevisionFromGateway {
    export type Interface = ICreatePageRevisionFromGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<PageGatewayDto | null>;
}
