import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { Redirect } from "~/domain/Redirect/Redirect.js";
import type { RedirectNotAuthorizedError } from "~/domain/Redirect/errors.js";
import type { RedirectPersistenceError } from "~/domain/Redirect/errors.js";

export interface ListRedirectsGatewayParams {
    search?: string;
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
}

export interface ListRedirectsMeta {
    cursor: string | null;
    totalCount: number;
    hasMoreItems: boolean;
}

export interface ListRedirectsGatewayResult {
    data: Redirect[];
    meta: ListRedirectsMeta;
}

// Use Case

/**
 * The errors listing redirects can fail with. Extensions add their own with a module
 * augmentation of this interface.
 */
export interface IListRedirectsErrors {
    notAuthorized: RedirectNotAuthorizedError;
    persistence: RedirectPersistenceError;
    domain: DomainError;
}

type UseCaseError = IListRedirectsErrors[keyof IListRedirectsErrors];

export interface IListRedirectsUseCase {
    execute(
        params: ListRedirectsGatewayParams
    ): Promise<Result<ListRedirectsGatewayResult, UseCaseError>>;
}

export const ListRedirectsUseCase = createAbstraction<IListRedirectsUseCase>(
    "WebsiteBuilder/ListRedirectsUseCase"
);

export namespace ListRedirectsUseCase {
    export type Interface = IListRedirectsUseCase;
    export type Params = ListRedirectsGatewayParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<ListRedirectsGatewayResult, UseCaseError>>;
}

// Repository

export interface IListRedirectsRepositoryErrors {
    notAuthorized: RedirectNotAuthorizedError;
    persistence: RedirectPersistenceError;
    domain: DomainError;
}

type RepositoryError = IListRedirectsRepositoryErrors[keyof IListRedirectsRepositoryErrors];

export interface IListRedirectsRepository {
    execute(
        params: ListRedirectsGatewayParams
    ): Promise<Result<ListRedirectsGatewayResult, RepositoryError>>;
}

export const ListRedirectsRepository = createAbstraction<IListRedirectsRepository>(
    "WebsiteBuilder/ListRedirectsRepository"
);

export namespace ListRedirectsRepository {
    export type Interface = IListRedirectsRepository;
    export type Error = RepositoryError;
    export type Return = Promise<Result<ListRedirectsGatewayResult, RepositoryError>>;
}

// Gateway

export interface IListRedirectsGateway {
    /**
     * Resolves with a page of redirects. Throws `GatewayError` on any failure.
     */
    execute(params: ListRedirectsGatewayParams): Promise<ListRedirectsGatewayResult>;
}

export const ListRedirectsGateway = createAbstraction<IListRedirectsGateway>(
    "WebsiteBuilder/ListRedirectsGateway"
);

export namespace ListRedirectsGateway {
    export type Interface = IListRedirectsGateway;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<ListRedirectsGatewayResult>;
}
