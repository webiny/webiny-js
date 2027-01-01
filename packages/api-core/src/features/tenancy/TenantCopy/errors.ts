import { BaseError } from "@webiny/feature/api";
import type { CatchUpConflictData } from "~/domain/tenancy/CatchUpConflict.js";
import type { TenantDataConflict } from "~/domain/tenancy/TenantDataConflict.js";
import type { TenantDataDifference } from "~/domain/tenancy/TenantDataDifference.js";
import type { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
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

/* `items` can be only the first ones of `count`. */
const describe = (items: { message: string }[], count = items.length): string => {
    const named = items.slice(0, MAX_NAMED).map(item => item.message);
    if (count > named.length) {
        named.push(`and ${count - named.length} more`);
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

type AccessNotRefreshedData = { conflictCount: number; conflicts: CatchUpConflictData[] };

/* Users, roles or keys were changed during the copy, in a way that the target refuses. */
export class TenantCopyAccessNotRefreshedError extends BaseError<AccessNotRefreshedData> {
    override readonly code = "Tenancy/TenantCopyAccess/NotRefreshed" as const;

    constructor(storage: string, conflictCount: number, conflicts: CatchUpConflictData[]) {
        super({
            message: `The tenant can't be moved to ${TenantStorageId.from(storage).describe()}, because of a change made during the copy: ${describe(conflicts, conflictCount)}.`,
            data: { conflictCount, conflicts }
        });
    }
}

export class TenantCopyDiffersError extends BaseError<{ differences: TenantDataDifference[] }> {
    override readonly code = "Tenancy/TenantCopy/Differs" as const;

    constructor(storage: string, differences: TenantDataDifference[]) {
        super({
            message: `The copy on ${TenantStorageId.from(storage).describe()} differs from what was copied: ${describe(differences)}.`,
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

/* The tenant runs on another storage than the one a round would bring up to date. */
export class TenantCatchUpTargetNotInUseError extends BaseError<{
    storage: string;
    tenantId: string;
}> {
    override readonly code = "Tenancy/TenantCatchUpTarget/NotInUse" as const;

    constructor(storage: string, tenantId: string) {
        super({
            message: `Tenant "${tenantId}" doesn't run on ${TenantStorageId.from(storage).describe()}, so there is nothing to catch up on there.`,
            data: { storage, tenantId }
        });
    }
}

/* Another copy has replaced the data that this one wrote, or this one was finished. */
export class TenantCopyNotCurrentError extends BaseError<{ tenantId: string; copyId: string }> {
    override readonly code = "Tenancy/TenantCopy/NotCurrent" as const;

    constructor(tenantId: string, copyId: string) {
        super({
            message: `The data of tenant "${tenantId}" can no longer be changed by this copy: another one has started, or it was finished.`,
            data: { tenantId, copyId }
        });
    }
}

/*
 * A record of another tenant on the target has a value that no two tenants can share. It was added there
 * after the check for conflicts.
 */
export class TenantCopyRecordTakenError extends BaseError<{ kind: string; field: string }> {
    override readonly code = "Tenancy/TenantCopyRecord/Taken" as const;

    constructor(kind: TenantDataKind, field: string) {
        super({
            message: `One of the ${kind.label} can't be copied, because another tenant on the storage has one with the same ${field}.`,
            data: { kind: kind.id, field }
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
