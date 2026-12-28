import { BaseError } from "@webiny/feature/api";
import { TenantStorageId } from "~/features/tenancy/TenantStorages/TenantStorageId.js";

export class TenantStorageNotChangedError extends BaseError<{ tenantId: string; storage: string }> {
    override readonly code = "Tenancy/TenantStorage/NotChanged" as const;

    constructor(tenantId: string, storage: string, error: Error) {
        super(
            {
                message: `Could not make tenant "${tenantId}" run on ${TenantStorageId.from(storage).describe()}: ${error.message}`,
                data: { tenantId, storage }
            },
            { stack: error.stack }
        );
    }
}
