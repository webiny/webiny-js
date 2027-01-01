import { Result } from "@webiny/feature/api";
import { TenantScopes } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageReadiness } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { TenantMoveTargetError } from "~/api/domain/errors.js";
import { TenantMoveTarget } from "~/api/domain/TenantMoveTarget.js";
import { MoveTargetChecker as Abstraction } from "./abstractions.js";

class MoveTargetCheckerImpl implements Abstraction.Interface {
    public constructor(
        private readonly storages: TenantStorages.Interface,
        private readonly tenantScopes: TenantScopes.Interface
    ) {}

    public async check(tenant: Tenant, storage: string): Abstraction.Return {
        const declared = this.storages.get(storage);
        if (!declared) {
            return Result.fail(TenantMoveTargetError.notConfigured(storage));
        }
        const refusal = TenantMoveTarget.from(declared).getRefusal();
        if (refusal) {
            return Result.fail(TenantMoveTargetError[refusal](storage));
        }
        if (this.storages.forTenant(tenant).equals(TenantStorageId.from(storage))) {
            return Result.fail(TenantMoveTargetError.current(storage, tenant.id));
        }
        return this.checkReadiness(tenant, storage);
    }

    private async checkReadiness(tenant: Tenant, storage: string): Abstraction.Return {
        try {
            return await this.tenantScopes.withTenant(
                tenant,
                async scope => {
                    for (const readiness of scope.resolveAll(TenantStorageReadiness)) {
                        const ready = await readiness.check();
                        if (ready.isFail()) {
                            const { message, data } = ready.error;
                            return Result.fail(
                                TenantMoveTargetError[data.problem](storage, message)
                            );
                        }
                    }
                    return Result.ok();
                },
                { storage, allowDisabled: true }
            );
        } catch (error) {
            const { message } = error as Error;
            return Result.fail(TenantMoveTargetError.unreachable(storage, message));
        }
    }
}

export const MoveTargetChecker = Abstraction.createImplementation({
    implementation: MoveTargetCheckerImpl,
    dependencies: [TenantStorages, TenantScopes]
});
