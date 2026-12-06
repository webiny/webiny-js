import { createAbstraction } from "@webiny/feature/admin";
import type { Result } from "@webiny/feature/admin";
import type { DomainError } from "@webiny/feature/admin";
import type { GatewayError } from "@webiny/app/errors/index.js";
import type { PageNotAuthorizedError } from "~/domain/Page/errors.js";
import type { Page } from "~/domain/Page/Page.js";
import type { WbListMeta } from "~/types.js";

// Extension point for field selection
export interface IListPagesGraphQLFieldSelection {
    getSelection(): string[];
}

export const ListPagesGraphQLFieldSelection = createAbstraction<IListPagesGraphQLFieldSelection>(
    "ListPagesGraphQLFieldSelection"
);

export namespace ListPagesGraphQLFieldSelection {
    export type Interface = IListPagesGraphQLFieldSelection;
}

// Gateway

export interface IListPagesGatewayParams {
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
    search?: string;
}

export interface IListPagesGatewayResult {
    data: Page[];
    meta: WbListMeta;
}

export interface IListPagesGateway {
    /**
     * Throws `GatewayError` on any failure.
     */
    execute(params: IListPagesGatewayParams): Promise<IListPagesGatewayResult>;
}

export const ListPagesGateway = createAbstraction<IListPagesGateway>(
    "WebsiteBuilder/ListPagesGateway"
);

export namespace ListPagesGateway {
    export type Interface = IListPagesGateway;
    export type Params = IListPagesGatewayParams;
    // Thrown, never returned: the repository turns it into a failed `Result`.
    export type Error = GatewayError;
    export type Return = Promise<IListPagesGatewayResult>;
}

// Repository

export interface IListPagesRepositoryParams {
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
    search?: string;
}

export interface IListPagesRepositoryResult {
    data: Page[];
    meta: WbListMeta;
}

export interface IListPagesRepositoryErrors {
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type RepositoryError = IListPagesRepositoryErrors[keyof IListPagesRepositoryErrors];

export interface IListPagesRepository {
    execute(
        params: IListPagesRepositoryParams
    ): Promise<Result<IListPagesRepositoryResult, RepositoryError>>;
}

export const ListPagesRepository = createAbstraction<IListPagesRepository>(
    "WebsiteBuilder/ListPagesRepository"
);

export namespace ListPagesRepository {
    export type Interface = IListPagesRepository;
    export type Params = IListPagesRepositoryParams;
    export type Error = RepositoryError;
    export type Return = Promise<Result<IListPagesRepositoryResult, RepositoryError>>;
}

// UseCase

export interface IListPagesUseCaseParams {
    where?: Record<string, unknown>;
    sort?: string[];
    limit?: number;
    after?: string;
    search?: string;
}

export interface IListPagesUseCaseResult {
    data: Page[];
    meta: WbListMeta;
}

/**
 * The errors listing pages can fail with. An extension adds its own error class here with a
 * module augmentation, so `result.error.is(code)` autocompletes the code and narrows `data`.
 */
export interface IListPagesErrors {
    notAuthorized: PageNotAuthorizedError;
    domain: DomainError;
}

type UseCaseError = IListPagesErrors[keyof IListPagesErrors];

export interface IListPagesUseCase {
    execute(
        params: IListPagesUseCaseParams
    ): Promise<Result<IListPagesUseCaseResult, UseCaseError>>;
}

export const ListPagesUseCase = createAbstraction<IListPagesUseCase>(
    "WebsiteBuilder/ListPagesUseCase"
);

export namespace ListPagesUseCase {
    export type Interface = IListPagesUseCase;
    export type Params = IListPagesUseCaseParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<IListPagesUseCaseResult, UseCaseError>>;
}
