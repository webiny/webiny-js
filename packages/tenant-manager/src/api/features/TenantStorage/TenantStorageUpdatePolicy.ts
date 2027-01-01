import { Result } from "@webiny/feature/api";
import { GetTenantByIdUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageLockedError } from "~/api/domain/errors.js";
import { TenantStorageUpdatePolicy as PolicyAbstraction } from "./abstractions.js";

class TenantStorageUpdatePolicy implements PolicyAbstraction.Interface {
    constructor(private readonly getTenantById: GetTenantByIdUseCase.Interface) {}

    async resolve(
        input: PolicyAbstraction.Input
    ): Promise<Result<TenantStorageId | null, PolicyAbstraction.Error>> {
        const stored = TenantStorageId.parse(input.stored);
        const requested = TenantStorageId.parse(input.requested);

        if (!input.isInstalled) {
            return Result.ok(requested ?? stored);
        }
        if (!requested && !stored) {
            // With one storage, the Tenant model has no field for it.
            return Result.ok(null);
        }

        const installedOn = (await this.recordedStorage(input.tenantId)) ?? stored;
        if (!installedOn || !requested) {
            return Result.ok(installedOn ?? requested);
        }
        // An entry that a switch didn't get to still names the old storage, and so does its form.
        const isUnchanged = stored !== null && requested.equals(stored);
        if (!requested.equals(installedOn) && !isUnchanged) {
            return Result.fail(new TenantStorageLockedError(input.tenantId));
        }
        return Result.ok(installedOn);
    }

    /* `null` when there is no such tenant: it has no data on any storage. */
    private async recordedStorage(tenantId: string): Promise<TenantStorageId | null> {
        const tenant = await this.getTenantById.execute(tenantId);
        if (tenant.isFail()) {
            return null;
        }
        return TenantStorageId.parse(tenant.value.settings?.storage);
    }
}

export default PolicyAbstraction.createImplementation({
    implementation: TenantStorageUpdatePolicy,
    dependencies: [GetTenantByIdUseCase]
});
