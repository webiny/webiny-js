import { Result } from "@webiny/feature/api";
import { TenantNotFoundError } from "~/features/requestContext/TenantNotFoundError.js";
import { TenantCache } from "~/features/tenancy/shared/abstractions.js";
import { TenancyStorageOperations } from "~/features/tenancy/shared/storageOperations.js";
import { TenantStorageId } from "~/features/tenancy/TenantStorages/TenantStorageId.js";
import { ChangeTenantStorageRepository as Abstraction } from "./abstractions.js";
import type { ChangeTenantStorageUseCase } from "./abstractions.js";
import { TenantStorageNotChangedError } from "./errors.js";

class ChangeTenantStorageRepositoryImpl implements Abstraction.Interface {
    public constructor(
        private readonly storageOperations: TenancyStorageOperations.Interface,
        private readonly cache: TenantCache.Interface
    ) {}

    public async change({
        tenantId,
        storage
    }: ChangeTenantStorageUseCase.Input): Abstraction.Return {
        try {
            // Not from the cache: the whole record is written back.
            const [tenant] = await this.storageOperations.getTenantsByIds([tenantId]);
            if (!tenant) {
                return Result.fail(new TenantNotFoundError(tenantId));
            }
            const settings = TenantStorageId.from(storage).replaceIn(tenant.settings);
            const savedOn = new Date().toISOString();
            const changed = { ...tenant, settings, savedOn };
            await this.storageOperations.updateTenant(changed);
            this.cache.clear(tenantId);
            this.cache.prime(tenantId, changed);
            return Result.ok(changed);
        } catch (error) {
            this.cache.clear(tenantId);
            return Result.fail(new TenantStorageNotChangedError(tenantId, storage, error as Error));
        }
    }
}

export const ChangeTenantStorageRepository = Abstraction.createImplementation({
    implementation: ChangeTenantStorageRepositoryImpl,
    dependencies: [TenancyStorageOperations, TenantCache]
});
