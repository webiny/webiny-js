import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { AuthorizationCode } from "~/api/domain/types.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface IAuthorizationCodeRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = IAuthorizationCodeRepositoryErrors[keyof IAuthorizationCodeRepositoryErrors];

/**
 * Authorization codes, by the hash of the code. An expired code reads as `null`. A redeemed code
 * stays until it expires, with `usedAt` set, so presenting it again can be told apart from a code
 * that never existed and revoke its grant.
 */
export interface IAuthorizationCodeRepository {
    create(code: AuthorizationCode): Promise<Result<void, RepositoryError>>;
    get(codeHash: string): Promise<Result<AuthorizationCode | null, RepositoryError>>;
    markUsed(codeHash: string, usedAt: number): Promise<Result<void, RepositoryError>>;
    delete(codeHash: string): Promise<Result<void, RepositoryError>>;
}

export const AuthorizationCodeRepository = createAbstraction<IAuthorizationCodeRepository>(
    "OAuth/AuthorizationCodeRepository"
);

export namespace AuthorizationCodeRepository {
    export type Interface = IAuthorizationCodeRepository;
    export type Error = RepositoryError;
}
