/* The user has a record in this tenant. */
interface TenantRecord {
    tenant: string;
}

/* The user was removed from this tenant a moment ago. */
interface RemovedTenantRecord {
    removedTenant: string;
}

/*
 * This storage was asked for the user, together with every other one that wasn't asked before. None of
 * them failed, no tenant was without a storage, and all tenants they answered with are in the records.
 */
interface AskedStorageRecord {
    askedStorage: string;
}

export type UserTenantsRecord = TenantRecord | RemovedTenantRecord | AskedStorageRecord;

/*
 * What root knows about the tenants a user is in. Until a storage was asked, the user can be in tenants
 * on it that aren't listed.
 */
export class UserTenants {
    private constructor(
        private readonly tenants: ReadonlySet<string>,
        private readonly askedStorages: ReadonlySet<string>
    ) {}

    static none(): UserTenants {
        return new UserTenants(new Set(), new Set());
    }

    static fromRecords(records: UserTenantsRecord[]): UserTenants {
        const tenants = new Set<string>();
        const askedStorages = new Set<string>();
        for (const record of records) {
            if ("tenant" in record) {
                tenants.add(record.tenant);
            } else if ("askedStorage" in record) {
                askedStorages.add(record.askedStorage);
            }
        }
        return new UserTenants(tenants, askedStorages);
    }

    static tenantRecord(tenantId: string): UserTenantsRecord {
        return { tenant: tenantId };
    }

    static removedTenantRecord(tenantId: string): UserTenantsRecord {
        return { removedTenant: tenantId };
    }

    static askedStorageRecord(storageId: string): UserTenantsRecord {
        return { askedStorage: storageId };
    }

    get tenantIds(): string[] {
        return [...this.tenants];
    }

    wasAskedOn(storageId: string): boolean {
        return this.askedStorages.has(storageId);
    }

    /* Whether no other tenant can turn up on any of these storages. */
    isCompleteOn(storageIds: string[]): boolean {
        return storageIds.every(storageId => this.wasAskedOn(storageId));
    }

    /* The ones among these tenants that aren't known yet. */
    missingFrom(tenantIds: string[]): string[] {
        return [...new Set(tenantIds)].filter(tenantId => !this.tenants.has(tenantId));
    }

    including(tenantIds: string[]): UserTenants {
        return new UserTenants(new Set([...this.tenants, ...tenantIds]), this.askedStorages);
    }
}
