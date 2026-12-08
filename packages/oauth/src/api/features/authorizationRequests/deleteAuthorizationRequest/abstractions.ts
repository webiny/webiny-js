import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface IDeleteAuthorizationRequestRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IDeleteAuthorizationRequestRepositoryErrors[keyof IDeleteAuthorizationRequestRepositoryErrors];

/**
 * Reads and writes the authorization requests of the tenant scope it is resolved from.
 * `DeleteAuthorizationRequestUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IDeleteAuthorizationRequestRepository {
    execute(id: string): Promise<Result<void, RepositoryError>>;
}

export const DeleteAuthorizationRequestRepository =
    createAbstraction<IDeleteAuthorizationRequestRepository>(
        "OAuth/DeleteAuthorizationRequestRepository"
    );

export namespace DeleteAuthorizationRequestRepository {
    export type Interface = IDeleteAuthorizationRequestRepository;
    export type Error = RepositoryError;
}

export interface IDeleteAuthorizationRequestUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    IDeleteAuthorizationRequestUseCaseErrors[keyof IDeleteAuthorizationRequestUseCaseErrors];

/**
 * Deletes an answered `/oauth/authorize` request. One that is already gone is not an error. OAuth
 * records live in the root tenant, whichever tenant's scope this is used from.
 */
export interface IDeleteAuthorizationRequestUseCase {
    execute(id: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteAuthorizationRequestUseCase =
    createAbstraction<IDeleteAuthorizationRequestUseCase>(
        "OAuth/DeleteAuthorizationRequestUseCase"
    );

export namespace DeleteAuthorizationRequestUseCase {
    export type Interface = IDeleteAuthorizationRequestUseCase;
    export type Error = UseCaseError;
}
