import { Result } from "@webiny/feature/api";
import { RootTenantId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantContext } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { MovableStorages } from "~/api/domain/MovableStorages.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { CheckDataSyncPossibleUseCase as Abstraction } from "./abstractions.js";

class CheckDataSyncPossibleUseCaseImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenantAccess: TenantAccess.Interface,
        private readonly tenantContext: TenantContext.Interface,
        private readonly storages: TenantStorages.Interface
    ) {}

    public async execute(): Abstraction.Return {
        if (RootTenantId.isRoot(this.tenantContext.getTenant().id)) {
            return Result.ok(false);
        }
        const declared = MovableStorages.from(this.storages.list());
        return Result.ok(declared.allowMoves() && (await this.tenantAccess.isInCurrentTenant()));
    }
}

export const CheckDataSyncPossibleUseCase = Abstraction.createImplementation({
    implementation: CheckDataSyncPossibleUseCaseImpl,
    dependencies: [TenantAccess, TenantContext, TenantStorages]
});
