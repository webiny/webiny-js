import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface IDeleteGrantRefreshTokensRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError =
    IDeleteGrantRefreshTokensRepositoryErrors[keyof IDeleteGrantRefreshTokensRepositoryErrors];

/**
 * Reads and writes the refresh tokens of the tenant scope it is resolved from.
 * `DeleteGrantRefreshTokensUseCase` resolves it from root's, where every OAuth record lives.
 */
export interface IDeleteGrantRefreshTokensRepository {
    execute(grantId: string): Promise<Result<void, RepositoryError>>;
}

export const DeleteGrantRefreshTokensRepository =
    createAbstraction<IDeleteGrantRefreshTokensRepository>(
        "OAuth/DeleteGrantRefreshTokensRepository"
    );

export namespace DeleteGrantRefreshTokensRepository {
    export type Interface = IDeleteGrantRefreshTokensRepository;
    export type Error = RepositoryError;
}

export interface IDeleteGrantRefreshTokensUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError =
    IDeleteGrantRefreshTokensUseCaseErrors[keyof IDeleteGrantRefreshTokensUseCaseErrors];

/**
 * Deletes every refresh token of a grant, rotated or not, for when the grant goes. OAuth records
 * live in the root tenant, whichever tenant's scope this is used from.
 */
export interface IDeleteGrantRefreshTokensUseCase {
    execute(grantId: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteGrantRefreshTokensUseCase = createAbstraction<IDeleteGrantRefreshTokensUseCase>(
    "OAuth/DeleteGrantRefreshTokensUseCase"
);

export namespace DeleteGrantRefreshTokensUseCase {
    export type Interface = IDeleteGrantRefreshTokensUseCase;
    export type Error = UseCaseError;
}
