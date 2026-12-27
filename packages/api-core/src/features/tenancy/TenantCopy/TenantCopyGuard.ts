import { Result } from "@webiny/feature/api";
import { TenantCopyGuard as GuardAbstraction } from "./abstractions.js";
import { TenantCopyTargetInUseError } from "./errors.js";
import { TenantCopyTenantNotFoundError } from "./errors.js";
import { TenancyStorageOperations } from "~/features/tenancy/shared/storageOperations.js";
import { TenantScopes } from "~/features/tenancy/TenantScopes/abstractions.js";
import { TenantStorages } from "~/features/tenancy/TenantStorages/abstractions.js";
import { TenantStorageId } from "~/features/tenancy/TenantStorages/TenantStorageId.js";

class TenantCopyGuardImpl implements GuardAbstraction.Interface {
    public constructor(
        private readonly tenantScopes: TenantScopes.Interface,
        private readonly storages: TenantStorages.Interface
    ) {}

    public async assertNotInUse(tenantId: string, storage: string): GuardAbstraction.Return {
        // Not through `TenantCache`: the record can have changed since the request read it.
        const [tenant] = await this.tenantScopes.withRootTenant(scope => {
            return scope.resolve(TenancyStorageOperations).getTenantsByIds([tenantId]);
        });
        if (!tenant) {
            return Result.fail(new TenantCopyTenantNotFoundError(tenantId));
        }
        if (this.storages.forTenant(tenant).equals(TenantStorageId.from(storage))) {
            return Result.fail(new TenantCopyTargetInUseError(storage, tenantId));
        }
        return Result.ok();
    }
}

export const TenantCopyGuard = GuardAbstraction.createImplementation({
    implementation: TenantCopyGuardImpl,
    dependencies: [TenantScopes, TenantStorages]
});
