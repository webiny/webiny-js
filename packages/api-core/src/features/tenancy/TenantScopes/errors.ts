import { BaseError } from "@webiny/feature/api";

/**
 * A tenant scope was asked for on a storage the deploy doesn't declare: the tenant's
 * `settings.storage` names one that was removed, or a caller asked for one by mistake. Thrown before
 * anything connects to it.
 */
export class TenantStorageNotConfiguredError extends BaseError<{
    storage: string;
    tenantId: string;
}> {
    override readonly code = "Tenancy/TenantStorage/NotConfigured" as const;

    constructor(storage: string, tenantId: string) {
        super({
            message: `Tenant "${tenantId}" runs on storage "${storage}", but storage "${storage}" is not configured in this deploy.`,
            data: { storage, tenantId }
        });
    }
}

/** A tenant scope was asked for, but the request has no registration to build one with. */
export class MissingTenantScopeRegistrationError extends BaseError {
    override readonly code = "Tenancy/TenantScope/MissingRegistration" as const;

    constructor() {
        super({
            message:
                "The request container has no TenantScopeRegistration, so no tenant scope can be built. Register the API's request stack with registerApiRequestStack(), which registers it."
        });
    }
}

/**
 * A container that holds the whole API for one tenant (a test harness that builds no tenant scopes)
 * was asked for another tenant's scope.
 */
export class NoTenantScopesError extends BaseError<{
    tenantId: string | undefined;
    requestedTenantId: string;
}> {
    override readonly code = "Tenancy/TenantScope/NotBuilt" as const;

    constructor(tenantId: string | undefined, requestedTenantId: string) {
        super({
            message: `This container holds the API for tenant "${tenantId ?? "(none)"}" only and builds no tenant scopes, so it can't run work in tenant "${requestedTenantId}". Build the request with tenant scopes: registerApiRequestStack(), or createTenantScopedChild() in tests.`,
            data: { tenantId, requestedTenantId }
        });
    }
}

/**
 * A scope was entered while it registers: an extension or feature called `withTenant()` or
 * `withRootTenant()` for the scope it is registering in. It would wait for itself forever.
 */
export class TenantScopeInBuildError extends BaseError<{ scope: string }> {
    override readonly code = "Tenancy/TenantScope/InBuild" as const;

    constructor(scope: string) {
        super({
            message: `The tenant scope "${scope}" was entered while it is being built. Enter it from a resolver, a handler or a use case, not while it registers.`,
            data: { scope }
        });
    }
}
