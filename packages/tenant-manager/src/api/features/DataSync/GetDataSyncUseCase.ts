import { Result } from "@webiny/feature/api";
import { TenantContext } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { NotAuthorizedError } from "@webiny/api-core/features/security/shared/errors.js";
import { DataSync } from "~/api/domain/DataSync.js";
import { MovableStorages } from "~/api/domain/MovableStorages.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { TenantMovesRepository } from "../TenantMove/abstractions.js";
import { GetDataSyncUseCase as Abstraction } from "./abstractions.js";

class GetDataSyncUseCaseImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenantAccess: TenantAccess.Interface,
        private readonly tenantContext: TenantContext.Interface,
        private readonly storages: TenantStorages.Interface,
        private readonly moves: TenantMovesRepository.Interface
    ) {}

    public async execute(): Abstraction.Return {
        if (!(await this.tenantAccess.isInCurrentTenant())) {
            return Result.fail(new NotAuthorizedError());
        }
        // Every page of the Admin asks when it's loaded: most projects have nothing to look up.
        if (!MovableStorages.from(this.storages.list()).allowMoves()) {
            return Result.ok(null);
        }
        const tenant = this.tenantContext.getTenant();
        const latest = await this.moves.getLatest(tenant.id);
        if (latest.isFail()) {
            return Result.fail(latest.error);
        }
        const move = latest.value;
        // Where this very request runs. The move can be a moment behind, right after the switch.
        const storage = this.storages.forTenant(tenant);
        if (!move || !storage.equals(TenantStorageId.from(move.target))) {
            return Result.ok(null);
        }
        return Result.ok(DataSync.of(move).describe(new Date()));
    }
}

export const GetDataSyncUseCase = Abstraction.createImplementation({
    implementation: GetDataSyncUseCaseImpl,
    dependencies: [TenantAccess, TenantContext, TenantStorages, TenantMovesRepository]
});
