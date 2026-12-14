import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";

export interface ICreateGrantRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = ICreateGrantRepositoryErrors[keyof ICreateGrantRepositoryErrors];

/**
 * Reads and writes the grants of the tenant scope it is resolved from. `CreateGrantUseCase`
 * resolves it from root's, where every OAuth record lives.
 */
export interface ICreateGrantRepository {
    execute(grant: Grant): Promise<Result<void, RepositoryError>>;
}

export const CreateGrantRepository = createAbstraction<ICreateGrantRepository>(
    "OAuth/CreateGrantRepository"
);

export namespace CreateGrantRepository {
    export type Interface = ICreateGrantRepository;
    export type Error = RepositoryError;
}

export interface ICreateGrantUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = ICreateGrantUseCaseErrors[keyof ICreateGrantUseCaseErrors];

/**
 * Stores a new grant. Storage that supports it deletes the grant once it expires. OAuth records
 * live in the root tenant, whichever tenant's scope this is used from.
 */
export interface ICreateGrantUseCase {
    execute(grant: Grant): Promise<Result<void, UseCaseError>>;
}

export const CreateGrantUseCase = createAbstraction<ICreateGrantUseCase>(
    "OAuth/CreateGrantUseCase"
);

export namespace CreateGrantUseCase {
    export type Interface = ICreateGrantUseCase;
    export type Error = UseCaseError;
}
