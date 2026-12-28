import { Result } from "@webiny/feature/api";
import { GetTenantByIdUseCase as GetCoreTenantUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { ChangeTenantStorageUseCase } from "@webiny/api-core/features/tenancy/ChangeTenantStorage/index.js";
import { StorageCopyNotUsableError } from "~/api/domain/errors.js";
import { StorageCopyRunningError } from "~/api/domain/errors.js";
import { TenantNotFoundError } from "~/api/domain/errors.js";
import { TenantNotSwitchedError } from "~/api/domain/errors.js";
import type { StorageCopy } from "~/api/domain/StorageCopy.js";
import { GetTenantByIdUseCase } from "../GetTenantById/abstractions.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { UpdateTenantUseCase } from "../UpdateTenant/abstractions.js";
import { MoveTargetChecker } from "./abstractions.js";
import { StorageCopiesRepository } from "./abstractions.js";
import { SwitchTenantStorageUseCase as Abstraction } from "./abstractions.js";

class SwitchTenantStorageUseCaseImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenantAccess: TenantAccess.Interface,
        private readonly getTenantEntry: GetTenantByIdUseCase.Interface,
        private readonly getCoreTenant: GetCoreTenantUseCase.Interface,
        private readonly storages: TenantStorages.Interface,
        private readonly targetChecker: MoveTargetChecker.Interface,
        private readonly copies: StorageCopiesRepository.Interface,
        private readonly changeStorage: ChangeTenantStorageUseCase.Interface,
        private readonly updateTenantEntry: UpdateTenantUseCase.Interface
    ) {}

    public async execute({ tenantId, copyId }: Abstraction.Input): Abstraction.Return {
        const access = await this.tenantAccess.canMoveTenants();
        if (access.isFail()) {
            return Result.fail(access.error);
        }
        const usable = await this.getUsableCopy(tenantId, copyId);
        if (usable.isFail()) {
            return Result.fail(usable.error);
        }
        const copy = usable.value;
        const moved = await this.moveTenant(copy);
        if (moved.isFail()) {
            return Result.fail(moved.error);
        }
        return this.finish(copy);
    }

    private async getUsableCopy(
        tenantId: string,
        copyId: string
    ): Promise<Result<StorageCopy, Abstraction.Error>> {
        const latest = await this.copies.getLatest(tenantId);
        if (latest.isFail()) {
            return Result.fail(latest.error);
        }
        const copy = latest.value;
        if (copy?.isRunning(new Date())) {
            return Result.fail(new StorageCopyRunningError(tenantId));
        }
        if (copy?.id !== copyId) {
            return Result.fail(StorageCopyNotUsableError.notLatest(tenantId));
        }
        if (copy.isUsed()) {
            return Result.fail(StorageCopyNotUsableError.alreadyUsed(tenantId));
        }
        if (!copy.isWaitingForSwitch()) {
            return Result.fail(StorageCopyNotUsableError.notVerified(tenantId));
        }
        return Result.ok(copy);
    }

    /* Changes the tenant's own record, which decides where it runs. */
    private async moveTenant(copy: StorageCopy): Promise<Result<void, Abstraction.Error>> {
        const { tenantId, source, target } = copy;
        const tenant = await this.getCoreTenant.execute(tenantId);
        if (tenant.isFail()) {
            return Result.fail(new TenantNotFoundError(tenantId));
        }
        const current = this.storages.forTenant(tenant.value);
        if (current.equals(TenantStorageId.from(target))) {
            // An earlier switch stopped after this step.
            return Result.ok();
        }
        if (!current.equals(TenantStorageId.from(source))) {
            return Result.fail(StorageCopyNotUsableError.movedMeanwhile(tenantId));
        }
        const checked = await this.targetChecker.check(tenant.value, target);
        if (checked.isFail()) {
            return Result.fail(checked.error);
        }

        // From here on no copy can start: it would clear the storage the tenant is about to run on.
        const started = await this.copies.startSwitch(copy);
        if (started.isFail()) {
            return Result.fail(started.error);
        }
        if (!started.value) {
            return Result.fail(StorageCopyNotUsableError.notLatest(tenantId));
        }
        const changed = await this.changeStorage.execute({ tenantId, storage: target });
        if (changed.isFail()) {
            return Result.fail(new TenantNotSwitchedError(tenantId, changed.error));
        }
        return Result.ok();
    }

    /* Makes the Tenant Manager show it, and uses the copy up. */
    private async finish(copy: StorageCopy): Abstraction.Return {
        const { tenantId, target } = copy;
        // Not any earlier: DynamoDB reads an entry once per request, and the update writes back what
        // that read found. An edit saved in between would be undone.
        const entry = await this.getTenantEntry.execute(tenantId);
        if (entry.isFail()) {
            return Result.fail(new TenantNotSwitchedError(tenantId, entry.error));
        }
        const updated = await this.updateTenantEntry.execute(tenantId, {
            extensions: { ...entry.value.values.extensions, storage: target }
        });
        if (updated.isFail()) {
            return Result.fail(new TenantNotSwitchedError(tenantId, updated.error));
        }
        const switched = copy.markSwitched();
        const saved = await this.copies.saveSwitched(switched);
        if (saved.isFail()) {
            return Result.fail(new TenantNotSwitchedError(tenantId, saved.error));
        }
        return Result.ok(switched.toRecord());
    }
}

export const SwitchTenantStorageUseCase = Abstraction.createImplementation({
    implementation: SwitchTenantStorageUseCaseImpl,
    dependencies: [
        TenantAccess,
        GetTenantByIdUseCase,
        GetCoreTenantUseCase,
        TenantStorages,
        MoveTargetChecker,
        StorageCopiesRepository,
        ChangeTenantStorageUseCase,
        UpdateTenantUseCase
    ]
});
