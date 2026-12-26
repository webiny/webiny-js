import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { AuthorizationCode } from "~/api/domain/AuthorizationCode.js";

export interface IGetAuthorizationCodeRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IGetAuthorizationCodeRepositoryErrors[keyof IGetAuthorizationCodeRepositoryErrors];

/**
 * Reads and writes the authorization codes of the tenant scope it is resolved from.
 * `GetAuthorizationCodeUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IGetAuthorizationCodeRepository {
    execute(codeHash: string): Promise<Result<AuthorizationCode | null, RepositoryError>>;
}

export const GetAuthorizationCodeRepository = createAbstraction<IGetAuthorizationCodeRepository>(
    "OAuth/GetAuthorizationCodeRepository"
);

export namespace GetAuthorizationCodeRepository {
    export type Interface = IGetAuthorizationCodeRepository;
    export type Error = RepositoryError;
}

export interface IGetAuthorizationCodeUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = IGetAuthorizationCodeUseCaseErrors[keyof IGetAuthorizationCodeUseCaseErrors];

/**
 * An authorization code by the hash of the code. An expired code reads as `null`. A redeemed code
 * stays until it expires, with `usedAt` set, so presenting it again can be told apart from a code
 * that never existed and revoke its grant. OAuth records live in the root tenant, whichever
 * tenant's scope this is used from.
 */
export interface IGetAuthorizationCodeUseCase {
    execute(codeHash: string): Promise<Result<AuthorizationCode | null, UseCaseError>>;
}

export const GetAuthorizationCodeUseCase = createAbstraction<IGetAuthorizationCodeUseCase>(
    "OAuth/GetAuthorizationCodeUseCase"
);

export namespace GetAuthorizationCodeUseCase {
    export type Interface = IGetAuthorizationCodeUseCase;
    export type Error = UseCaseError;
}
