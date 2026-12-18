import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { AuthorizationRequest } from "~/api/domain/AuthorizationRequest.js";

export interface ICreateAuthorizationRequestRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    ICreateAuthorizationRequestRepositoryErrors[keyof ICreateAuthorizationRequestRepositoryErrors];

/**
 * Reads and writes the authorization requests of the tenant scope it is resolved from.
 * `CreateAuthorizationRequestUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface ICreateAuthorizationRequestRepository {
    execute(request: AuthorizationRequest): Promise<Result<void, RepositoryError>>;
}

export const CreateAuthorizationRequestRepository =
    createAbstraction<ICreateAuthorizationRequestRepository>(
        "OAuth/CreateAuthorizationRequestRepository"
    );

export namespace CreateAuthorizationRequestRepository {
    export type Interface = ICreateAuthorizationRequestRepository;
    export type Error = RepositoryError;
}

export interface ICreateAuthorizationRequestUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    ICreateAuthorizationRequestUseCaseErrors[keyof ICreateAuthorizationRequestUseCaseErrors];

/**
 * Stores an `/oauth/authorize` request that waits for the user in Admin. OAuth records live in the
 * root tenant, whichever tenant's scope this is used from.
 */
export interface ICreateAuthorizationRequestUseCase {
    execute(request: AuthorizationRequest): Promise<Result<void, UseCaseError>>;
}

export const CreateAuthorizationRequestUseCase =
    createAbstraction<ICreateAuthorizationRequestUseCase>(
        "OAuth/CreateAuthorizationRequestUseCase"
    );

export namespace CreateAuthorizationRequestUseCase {
    export type Interface = ICreateAuthorizationRequestUseCase;
    export type Error = UseCaseError;
}
