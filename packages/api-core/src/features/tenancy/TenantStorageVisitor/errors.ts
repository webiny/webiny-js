import { BaseError } from "@webiny/feature/api";

/** A storage didn't answer within the time its visitor could wait. */
export class StorageVisitTimeoutError extends BaseError<{ storage: string }> {
    override readonly code = "Tenancy/TenantStorageVisitor/Timeout" as const;

    constructor(storage: string, limitMs: number) {
        super({
            message: `Storage "${storage}" didn't answer within ${limitMs} ms.`,
            data: { storage }
        });
    }
}

/** The tenants couldn't be listed, so it isn't known which storages to visit. None was. */
export class TenantsNotListedError extends BaseError {
    override readonly code = "Tenancy/TenantStorageVisitor/TenantsNotListed" as const;

    constructor(error: Error) {
        super(
            { message: `Could not list the tenants of each storage: ${error.message}` },
            { stack: error.stack }
        );
    }
}
