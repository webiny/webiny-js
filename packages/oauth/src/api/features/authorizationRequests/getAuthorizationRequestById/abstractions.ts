import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { AuthorizationRequest } from "~/api/domain/AuthorizationRequest.js";

export interface IGetAuthorizationRequestByIdRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IGetAuthorizationRequestByIdRepositoryErrors[keyof IGetAuthorizationRequestByIdRepositoryErrors];

/**
 * Reads and writes the authorization requests of the tenant scope it is resolved from.
 * `GetAuthorizationRequestByIdUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IGetAuthorizationRequestByIdRepository {
    execute(id: string): Promise<Result<AuthorizationRequest | null, RepositoryError>>;
}

export const GetAuthorizationRequestByIdRepository =
    createAbstraction<IGetAuthorizationRequestByIdRepository>(
        "OAuth/GetAuthorizationRequestByIdRepository"
    );

export namespace GetAuthorizationRequestByIdRepository {
    export type Interface = IGetAuthorizationRequestByIdRepository;
    export type Error = RepositoryError;
}

export interface IGetAuthorizationRequestByIdUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    IGetAuthorizationRequestByIdUseCaseErrors[keyof IGetAuthorizationRequestByIdUseCaseErrors];

/**
 * A stored `/oauth/authorize` request by id. An expired request reads as `null`. OAuth records live
 * in the root tenant, whichever tenant's scope this is used from.
 */
export interface IGetAuthorizationRequestByIdUseCase {
    execute(id: string): Promise<Result<AuthorizationRequest | null, UseCaseError>>;
}

export const GetAuthorizationRequestByIdUseCase =
    createAbstraction<IGetAuthorizationRequestByIdUseCase>(
        "OAuth/GetAuthorizationRequestByIdUseCase"
    );

export namespace GetAuthorizationRequestByIdUseCase {
    export type Interface = IGetAuthorizationRequestByIdUseCase;
    export type Error = UseCaseError;
}
