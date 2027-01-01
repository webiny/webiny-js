import { BaseError } from "@webiny/feature/api";

/* Root's storage couldn't read or write how far a tenant has caught up. */
export class CatchUpProgressPersistenceError extends BaseError {
    override readonly code = "Tenancy/CatchUpProgress/PersistenceError" as const;

    constructor(error: Error) {
        super(
            { message: `Could not read or save how far a moved tenant is: ${error.message}` },
            { stack: error.stack }
        );
    }
}

/* It isn't known whether work of the tenant is still going on where it started. */
export class TenantStorageRunsNotReadError extends BaseError<{ tenantId: string }> {
    override readonly code = "Tenancy/TenantStorageRuns/NotRead" as const;

    constructor(tenantId: string, error: Error) {
        super(
            {
                message: `Could not find out what of tenant "${tenantId}" is still running: ${error.message}`,
                data: { tenantId }
            },
            { stack: error.stack }
        );
    }
}
