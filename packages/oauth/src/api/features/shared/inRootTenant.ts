import { Result } from "@webiny/feature/api";
import type { TenantScope } from "@webiny/api-core/exports/api/tenancy.js";
import type { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { OAuthPersistenceError } from "~/api/domain/errors.js";

// Not one model's failure: entering root's scope itself failed (its storage, its record).
const ROOT_SCOPE = "rootTenantScope";

/**
 * Runs `cb` in the root tenant's scope, where every OAuth record lives, whichever tenant the request
 * is for. Entering the scope can throw; that is reported like any other persistence failure.
 */
export const inRootTenant = async <T, E>(
    tenantScopes: TenantScopes.Interface,
    cb: (scope: TenantScope.Interface) => Promise<Result<T, E>>
): Promise<Result<T, E | OAuthPersistenceError>> => {
    try {
        return await tenantScopes.withRootTenant(cb);
    } catch (error) {
        const reason = error instanceof Error ? error : { message: String(error) };
        return Result.fail(new OAuthPersistenceError(ROOT_SCOPE, reason));
    }
};
