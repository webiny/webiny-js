import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { Grant } from "~/api/domain/Grant.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

/**
 * The tenant records of the tenants a grant covers, in the grant's order: the ones a token of the
 * grant can still be used in. A tenant that was deleted or is disabled is left out. Tenant records are root's data, so they are read in root's scope whatever scope resolves this.
 */
export interface ICoveredTenantsRepository {
    list(grant: Grant): Promise<Result<Tenant[], OAuthPersistenceError>>;
    /** The same for several grants at once, each tenant read once: by tenant id. */
    listForGrants(grants: Grant[]): Promise<Result<Map<string, Tenant>, OAuthPersistenceError>>;
}

export const CoveredTenantsRepository = createAbstraction<ICoveredTenantsRepository>(
    "OAuth/CoveredTenantsRepository"
);

export namespace CoveredTenantsRepository {
    export type Interface = ICoveredTenantsRepository;
}
