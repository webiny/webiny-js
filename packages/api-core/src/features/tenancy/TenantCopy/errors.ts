import { BaseError } from "@webiny/feature/api";
import type { TenantDataKinds } from "~/domain/tenancy/TenantDataKinds.js";
import { TenantStorageId } from "~/features/tenancy/TenantStorages/TenantStorageId.js";

type UnsupportedStorageData = { storage: string; kinds: string[] };

export class TenantCopySourceNotSupportedError extends BaseError<UnsupportedStorageData> {
    override readonly code = "Tenancy/TenantCopySource/NotSupported" as const;

    constructor(storage: string, kinds: TenantDataKinds) {
        super({
            message: `Tenants can't be moved away from ${TenantStorageId.from(storage).describe()}: it can't export ${kinds.describe()}.`,
            data: { storage, kinds: kinds.ids() }
        });
    }
}

export class TenantCopyTargetNotSupportedError extends BaseError<UnsupportedStorageData> {
    override readonly code = "Tenancy/TenantCopyTarget/NotSupported" as const;

    constructor(storage: string, kinds: TenantDataKinds) {
        super({
            message: `Tenants can't be moved to ${TenantStorageId.from(storage).describe()}: it can't import ${kinds.describe()}.`,
            data: { storage, kinds: kinds.ids() }
        });
    }
}

export class TenantCopyTargetInUseError extends BaseError<{ storage: string; tenantId: string }> {
    override readonly code = "Tenancy/TenantCopyTarget/InUse" as const;

    constructor(storage: string, tenantId: string) {
        super({
            message: `Tenant "${tenantId}" runs on ${TenantStorageId.from(storage).describe()}, so its data there can't be replaced by a copy.`,
            data: { storage, tenantId }
        });
    }
}

export class TenantCopyTenantNotFoundError extends BaseError<{ tenantId: string }> {
    override readonly code = "Tenancy/TenantCopyTenant/NotFound" as const;

    constructor(tenantId: string) {
        super({
            message: `Tenant "${tenantId}" doesn't exist, so its data can't be copied.`,
            data: { tenantId }
        });
    }
}

/* A storage failed to read, delete, write or rebuild data, or the caller's `afterBatch` failed. */
export class TenantCopyFailedError extends BaseError<{ error: Error }> {
    override readonly code = "Tenancy/TenantCopy/Failed" as const;

    constructor(error: Error) {
        super({ message: error.message, data: { error } }, { stack: error.stack });
    }
}
