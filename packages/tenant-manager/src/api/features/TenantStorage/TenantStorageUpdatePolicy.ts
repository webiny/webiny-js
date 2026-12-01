import { Result } from "@webiny/feature/api";
import { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageLockedError } from "~/api/domain/errors.js";
import { TenantStorageUpdatePolicy as PolicyAbstraction } from "./abstractions.js";

class TenantStorageUpdatePolicy implements PolicyAbstraction.Interface {
    resolve(
        input: PolicyAbstraction.Input
    ): Result<TenantStorageId | null, PolicyAbstraction.Error> {
        const stored = TenantStorageId.parse(input.stored);
        const requested = TenantStorageId.parse(input.requested);

        if (!requested) {
            return Result.ok(stored);
        }

        // An entry that names no storage was installed on the default one.
        const installedOn = stored ?? TenantStorageId.DEFAULT;
        if (input.isInstalled && !requested.equals(installedOn)) {
            return Result.fail(new TenantStorageLockedError(input.tenantId));
        }

        return Result.ok(requested);
    }
}

export default PolicyAbstraction.createImplementation({
    implementation: TenantStorageUpdatePolicy,
    dependencies: []
});
