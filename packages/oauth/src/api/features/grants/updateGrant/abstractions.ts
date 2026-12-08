import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";
import type { GrantDto } from "~/api/domain/types.js";

export type GrantChanges = Partial<
    Pick<GrantDto, "tenants" | "status" | "revokedAt" | "lastUsedAt">
>;

export interface IUpdateGrantRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = IUpdateGrantRepositoryErrors[keyof IUpdateGrantRepositoryErrors];

/**
 * Reads and writes the grants of the tenant scope it is resolved from. `UpdateGrantUseCase`
 * resolves it from root's, where every OAuth record lives.
 */
export interface IUpdateGrantRepository {
    execute(id: string, changes: GrantChanges): Promise<Result<void, RepositoryError>>;
}

export const UpdateGrantRepository = createAbstraction<IUpdateGrantRepository>(
    "OAuth/UpdateGrantRepository"
);

export namespace UpdateGrantRepository {
    export type Interface = IUpdateGrantRepository;
    export type Error = RepositoryError;
}

export interface IUpdateGrantUseCaseErrors {
    persistence: OAuthPersistenceError;
}

type UseCaseError = IUpdateGrantUseCaseErrors[keyof IUpdateGrantUseCaseErrors];

/**
 * Changes what can change on a grant: the tenants it covers (only ever fewer), its status, when it
 * was revoked, when it was last used. OAuth
 * records live in the root tenant, whichever tenant's scope this is used from.
 */
export interface IUpdateGrantUseCase {
    execute(id: string, changes: GrantChanges): Promise<Result<void, UseCaseError>>;
}

export const UpdateGrantUseCase = createAbstraction<IUpdateGrantUseCase>(
    "OAuth/UpdateGrantUseCase"
);

export namespace UpdateGrantUseCase {
    export type Interface = IUpdateGrantUseCase;
    export type Error = UseCaseError;
    export type Changes = GrantChanges;
}
