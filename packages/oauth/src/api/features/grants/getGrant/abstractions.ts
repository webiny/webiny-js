import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { Grant } from "~/api/domain/Grant.js";

export interface IGetGrantRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = IGetGrantRepositoryErrors[keyof IGetGrantRepositoryErrors];

/**
 * Reads and writes the grants of the tenant scope it is resolved from. `GetGrantUseCase` resolves
 * it from root's, where every OAuth record lives.
 */
export interface IGetGrantRepository {
    execute(id: string): Promise<Result<Grant | null, RepositoryError>>;
}

export const GetGrantRepository = createAbstraction<IGetGrantRepository>(
    "OAuth/GetGrantRepository"
);

export namespace GetGrantRepository {
    export type Interface = IGetGrantRepository;
    export type Error = RepositoryError;
}

export interface IGetGrantUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = IGetGrantUseCaseErrors[keyof IGetGrantUseCaseErrors];

/**
 * A grant by id. An expired grant reads as `null`. A revoked one is returned as it is: the caller
 * decides what revoked means for it. OAuth records live in the root tenant, whichever tenant's
 * scope this is used from.
 */
export interface IGetGrantUseCase {
    execute(id: string): Promise<Result<Grant | null, UseCaseError>>;
}

export const GetGrantUseCase = createAbstraction<IGetGrantUseCase>("OAuth/GetGrantUseCase");

export namespace GetGrantUseCase {
    export type Interface = IGetGrantUseCase;
    export type Error = UseCaseError;
}
