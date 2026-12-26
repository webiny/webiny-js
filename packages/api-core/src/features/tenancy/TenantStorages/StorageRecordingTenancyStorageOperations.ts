import { TenancyStorageOperations } from "~/features/tenancy/shared/storageOperations.js";
import type { Logger } from "~/features/logger/index.js";
import type { ListTenantsStorageParams, Tenant } from "~/types/tenancy.js";
import { TenantStorageId } from "./TenantStorageId.js";

interface StorageRecordingParams {
    storage: TenancyStorageOperations.Interface;
    /** The storage of the tenants whose records name none (`TenantStorages.forUnrecordedTenants`). */
    unrecordedStorage: TenantStorageId;
    logger: Logger.Interface | undefined;
}

/*
 * The tenant records' storage of a project with a main storage, whose records always name the storage
 * their tenant runs on. Records written before that was recorded name none. Those tenants all run on
 * the main storage (a tenant on any other has always had it recorded), so the first read by id writes
 * its id to the record. A list can hold the whole tenant catalog, so it only fills the id in and
 * writes nothing.
 */
export class StorageRecordingTenancyStorageOperations
    implements TenancyStorageOperations.Interface
{
    private static readonly CONCURRENT_WRITES = 10;

    constructor(private readonly params: StorageRecordingParams) {}

    async getTenantsByIds(ids: readonly string[]): Promise<Tenant[]> {
        const tenants = await this.params.storage.getTenantsByIds(ids);
        return this.withRecordedStorage(tenants);
    }

    async listTenants(params?: ListTenantsStorageParams): Promise<Tenant[]> {
        const { storage, unrecordedStorage } = this.params;
        const tenants = await storage.listTenants(params);
        return tenants.map(tenant => {
            return { ...tenant, settings: unrecordedStorage.recordIn(tenant.settings) };
        });
    }

    createTenant(data: Tenant): Promise<Tenant> {
        return this.params.storage.createTenant(data);
    }

    updateTenant(data: Tenant): Promise<Tenant> {
        return this.params.storage.updateTenant(data);
    }

    recordTenantStorage(tenant: Tenant, storage: string): Promise<Tenant | null> {
        return this.params.storage.recordTenantStorage(tenant, storage);
    }

    deleteTenant(id: string): Promise<void> {
        return this.params.storage.deleteTenant(id);
    }

    private async withRecordedStorage(tenants: Tenant[]): Promise<Tenant[]> {
        const size = StorageRecordingTenancyStorageOperations.CONCURRENT_WRITES;
        const recorded: (Tenant | null)[] = [];
        for (let start = 0; start < tenants.length; start += size) {
            const batch = tenants.slice(start, start + size);
            const results = await Promise.all(batch.map(tenant => this.ensureStorage(tenant)));
            recorded.push(...results);
        }
        return recorded.filter((tenant): tenant is Tenant => Boolean(tenant));
    }

    private async ensureStorage(tenant: Tenant | undefined): Promise<Tenant | null> {
        if (!tenant || TenantStorageId.parse(tenant.settings?.storage)) {
            return tenant ?? null;
        }

        const { storage, unrecordedStorage, logger } = this.params;
        try {
            const stored = await storage.recordTenantStorage(tenant, unrecordedStorage.toString());
            if (!stored) {
                return null;
            }
            return { ...stored, settings: unrecordedStorage.recordIn(stored.settings) };
        } catch (error) {
            // The tenant's storage is known even so, and the next read tries the write again.
            logger?.warn(
                { tenant: tenant.id, error },
                "[tenancy] Could not record the storage of a tenant."
            );
            return { ...tenant, settings: unrecordedStorage.recordIn(tenant.settings) };
        }
    }
}
