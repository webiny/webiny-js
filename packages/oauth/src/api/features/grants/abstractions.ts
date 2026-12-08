import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Grant } from "~/api/domain/Grant.js";
import type { GrantDto } from "~/api/domain/types.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface IGrantRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = IGrantRepositoryErrors[keyof IGrantRepositoryErrors];

export type GrantChanges = Partial<Pick<GrantDto, "status" | "revokedAt" | "lastUsedAt">>;

export interface IGrantListFilter {
    // Grants covering this tenant, among others or alone.
    tenant?: string;
    identityId?: string;
    // Expired grants are left out unless asked for, e.g. to delete them.
    includeExpired?: boolean;
}

/**
 * Grants, by id. An expired grant reads as `null`. A revoked one is returned as it is: the caller
 * decides what revoked means for it.
 */
export interface IGrantRepository {
    create(grant: Grant): Promise<Result<void, RepositoryError>>;
    get(id: string): Promise<Result<Grant | null, RepositoryError>>;
    update(id: string, changes: GrantChanges): Promise<Result<void, RepositoryError>>;
    delete(id: string): Promise<Result<void, RepositoryError>>;
    list(filter: IGrantListFilter): Promise<Result<Grant[], RepositoryError>>;
}

export const GrantRepository = createAbstraction<IGrantRepository>("OAuth/GrantRepository");

export namespace GrantRepository {
    export type Interface = IGrantRepository;
    export type Error = RepositoryError;
    export type Changes = GrantChanges;
    export type ListFilter = IGrantListFilter;
}
