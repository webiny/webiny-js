import { BaseError } from "@webiny/feature/api";
import type { TenantDataConflict } from "~/domain/tenancy/TenantDataConflict.js";
import type { TenantDataDifference } from "~/domain/tenancy/TenantDataDifference.js";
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

/* Names the first ones, because there can be thousands. */
const MAX_NAMED = 10;

const describe = (items: { message: string }[]): string => {
    const named = items.slice(0, MAX_NAMED).map(item => item.message);
    if (items.length > MAX_NAMED) {
        named.push(`and ${items.length - MAX_NAMED} more`);
    }
    return named.join("; ");
};

export class TenantCopyConflictsError extends BaseError<{ conflicts: TenantDataConflict[] }> {
    override readonly code = "Tenancy/TenantCopy/Conflicts" as const;

    constructor(storage: string, conflicts: TenantDataConflict[]) {
        super({
            message: `The tenant can't be copied to ${TenantStorageId.from(storage).describe()}, and nothing was changed there: ${describe(conflicts)}.`,
            data: { conflicts }
        });
    }
}

export class TenantCopyDiffersError extends BaseError<{ differences: TenantDataDifference[] }> {
    override readonly code = "Tenancy/TenantCopy/Differs" as const;

    constructor(storage: string, differences: TenantDataDifference[]) {
        super({
            message: `The copy on ${TenantStorageId.from(storage).describe()} differs from the tenant's data: ${describe(differences)}.`,
            data: { differences }
        });
    }
}

/*
 * The checkpoint is from before the storages' kinds of data changed, for example by a deploy. Only a new
 * copy can be finished.
 */
export class TenantCopyCheckpointNotUsableError extends BaseError<{ place: string }> {
    override readonly code = "Tenancy/TenantCopy/CheckpointNotUsable" as const;

    constructor(place: string) {
        super({
            message: `The copy can't continue from "${place}": what the storages can copy has changed since it stopped. Start a new copy.`,
            data: { place }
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
