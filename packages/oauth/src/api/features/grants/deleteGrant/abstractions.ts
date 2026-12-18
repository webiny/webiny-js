import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface IDeleteGrantRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = IDeleteGrantRepositoryErrors[keyof IDeleteGrantRepositoryErrors];

/**
 * Reads and writes the grants of the tenant scope it is resolved from. `DeleteGrantUseCase`
 * resolves it from root's, where every OAuth record lives.
 */
export interface IDeleteGrantRepository {
    execute(id: string): Promise<Result<void, RepositoryError>>;
}

export const DeleteGrantRepository = createAbstraction<IDeleteGrantRepository>(
    "OAuth/DeleteGrantRepository"
);

export namespace DeleteGrantRepository {
    export type Interface = IDeleteGrantRepository;
    export type Error = RepositoryError;
}

export interface IDeleteGrantUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = IDeleteGrantUseCaseErrors[keyof IDeleteGrantUseCaseErrors];

/**
 * Deletes a grant. One that is already gone is not an error. OAuth records live in the root tenant,
 * whichever tenant's scope this is used from.
 */
export interface IDeleteGrantUseCase {
    execute(id: string): Promise<Result<void, UseCaseError>>;
}

export const DeleteGrantUseCase = createAbstraction<IDeleteGrantUseCase>(
    "OAuth/DeleteGrantUseCase"
);

export namespace DeleteGrantUseCase {
    export type Interface = IDeleteGrantUseCase;
    export type Error = UseCaseError;
}
