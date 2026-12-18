import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { AuthorizationCode } from "~/api/domain/AuthorizationCode.js";

export interface ICreateAuthorizationCodeRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    ICreateAuthorizationCodeRepositoryErrors[keyof ICreateAuthorizationCodeRepositoryErrors];

/**
 * Reads and writes the authorization codes of the tenant scope it is resolved from.
 * `CreateAuthorizationCodeUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface ICreateAuthorizationCodeRepository {
    execute(code: AuthorizationCode): Promise<Result<void, RepositoryError>>;
}

export const CreateAuthorizationCodeRepository =
    createAbstraction<ICreateAuthorizationCodeRepository>(
        "OAuth/CreateAuthorizationCodeRepository"
    );

export namespace CreateAuthorizationCodeRepository {
    export type Interface = ICreateAuthorizationCodeRepository;
    export type Error = RepositoryError;
}

export interface ICreateAuthorizationCodeUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    ICreateAuthorizationCodeUseCaseErrors[keyof ICreateAuthorizationCodeUseCaseErrors];

/**
 * Stores a new authorization code, under the hash of the code. OAuth records live in the root
 * tenant, whichever tenant's scope this is used from.
 */
export interface ICreateAuthorizationCodeUseCase {
    execute(code: AuthorizationCode): Promise<Result<void, UseCaseError>>;
}

export const CreateAuthorizationCodeUseCase = createAbstraction<ICreateAuthorizationCodeUseCase>(
    "OAuth/CreateAuthorizationCodeUseCase"
);

export namespace CreateAuthorizationCodeUseCase {
    export type Interface = ICreateAuthorizationCodeUseCase;
    export type Error = UseCaseError;
}
