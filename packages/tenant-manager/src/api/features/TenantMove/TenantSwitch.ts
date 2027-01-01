import { Result } from "@webiny/feature/api";
import { GetTenantByIdUseCase as GetCoreTenantUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorageId } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { ChangeTenantStorageUseCase } from "@webiny/api-core/features/tenancy/ChangeTenantStorage/index.js";
import { TenantCatchUpRounds } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { TenantCatchUpTargetNotInUseError } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantCopyGuard } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { TenantMovePartFailedError } from "~/api/domain/errors.js";
import { TenantNotFoundError } from "~/api/domain/errors.js";
import { TenantNotSwitchedError } from "~/api/domain/errors.js";
import type { TenantMove } from "~/api/domain/TenantMove.js";
import { GetTenantByIdUseCase } from "../GetTenantById/abstractions.js";
import { UpdateTenantUseCase } from "../UpdateTenant/abstractions.js";
import { MoveTargetChecker } from "./abstractions.js";
import { TenantSwitch as Abstraction } from "./abstractions.js";
import type { OngoingMove } from "./OngoingMove.js";

class TenantSwitchImpl implements Abstraction.Interface {
    public constructor(
        private readonly getTenantEntry: GetTenantByIdUseCase.Interface,
        private readonly getCoreTenant: GetCoreTenantUseCase.Interface,
        private readonly storages: TenantStorages.Interface,
        private readonly targetChecker: MoveTargetChecker.Interface,
        private readonly rounds: TenantCatchUpRounds.Interface,
        private readonly changeStorage: ChangeTenantStorageUseCase.Interface,
        private readonly guard: TenantCopyGuard.Interface,
        private readonly updateTenantEntry: UpdateTenantUseCase.Interface
    ) {}

    public run(move: OngoingMove): Abstraction.Return {
        return this.attempt(async () => {
            const possible = await this.checkPossible(move.current);
            if (possible.isFail()) {
                return possible;
            }
            await move.save(move => move.enterStep("switch", new Date()));
            // From here on it can't be canceled, and no other move can start.
            await move.enterPhase("switching");
            const changed = await this.changeTenant(move);
            return changed.isFail() ? changed : this.complete(move);
        });
    }

    public resume(move: OngoingMove): Abstraction.Return {
        return this.attempt(async () => {
            const switched = await this.isSwitched(move.current);
            if (switched.isFail()) {
                return Result.fail(switched.error);
            }
            if (switched.value) {
                return this.complete(move);
            }
            await this.goBack(move);
            return Result.ok();
        });
    }

    private async attempt(work: () => Abstraction.Return): Abstraction.Return {
        try {
            return await work();
        } catch (error) {
            return Result.fail(TenantMovePartFailedError.from(error as Error));
        }
    }

    /* The deploy can have changed during the copy. */
    private async checkPossible({ tenantId, source, target }: TenantMove): Abstraction.Return {
        const tenant = await this.getCoreTenant.execute(tenantId);
        if (tenant.isFail()) {
            return Result.fail(new TenantNotFoundError(tenantId));
        }
        if (!this.storages.forTenant(tenant.value).equals(TenantStorageId.from(source))) {
            return Result.fail(TenantNotSwitchedError.movedMeanwhile(tenantId));
        }
        return this.targetChecker.check(tenant.value, target);
    }

    /* Changes the tenant's own record, which decides where it runs. */
    private async changeTenant(move: OngoingMove): Abstraction.Return {
        const { id: copyId, tenantId, source, target } = move.current;
        // First: whatever runs on the new storage must find out that it can lack data.
        const begun = await this.rounds.begin({ tenantId, copyId, source, target });
        if (begun.isFail()) {
            return this.stayBehind(move, begun.error);
        }
        const changed = await this.changeStorage.execute({ tenantId, storage: target });
        if (changed.isOk()) {
            return Result.ok();
        }
        // The answer can get lost after the record was changed.
        const switched = await this.isSwitched(move.current);
        if (switched.isFail()) {
            return Result.fail(switched.error);
        }
        return switched.value ? Result.ok() : this.stayBehind(move, changed.error);
    }

    /*
     * The tenant is sure to run where it was. A move that isn't tried again by itself must not count as
     * one that may have switched the tenant: only that one could go on then, and no other could start.
     */
    private async stayBehind(move: OngoingMove, error: Error): Abstraction.Return {
        if (!move.current.canTryAgainByItself(error)) {
            await this.goBack(move);
        }
        return Result.fail(TenantNotSwitchedError.failed(move.current.tenantId, error));
    }

    /* To before the switch, which didn't happen. */
    private async goBack(move: OngoingMove): Promise<void> {
        await move.save(move => move.returnToAccess(new Date()));
        await move.enterPhase("copying");
    }

    private async isSwitched({
        tenantId,
        target
    }: TenantMove): Promise<Result<boolean, TenantCopyGuard.Error>> {
        const inUse = await this.guard.assertInUse(tenantId, target);
        if (inUse.isOk()) {
            return Result.ok(true);
        }
        const isElsewhere = inUse.error instanceof TenantCatchUpTargetNotInUseError;
        return isElsewhere ? Result.ok(false) : Result.fail(inUse.error);
    }

    /* Safe to repeat. */
    private async complete(move: OngoingMove): Abstraction.Return {
        await move.save(move => move.markSwitched(new Date()));
        const updated = await this.updateEntry(move.current);
        if (updated.isFail()) {
            return updated;
        }
        await move.save(move => move.enterStep("catchUp", new Date()));
        await move.enterPhase("catchingUp");
        return Result.ok();
    }

    /* Makes the Tenant Manager show it. */
    private async updateEntry({ tenantId, target }: TenantMove): Abstraction.Return {
        // Not any earlier: DynamoDB reads an entry once per request, and the update writes back what
        // that read found. An edit saved in between would be undone.
        const entry = await this.getTenantEntry.execute(tenantId);
        if (entry.isFail()) {
            return Result.fail(TenantNotSwitchedError.entryNotUpdated(tenantId, entry.error));
        }
        if (entry.value.storage === target) {
            return Result.ok();
        }
        const updated = await this.updateTenantEntry.execute(tenantId, {
            extensions: { ...entry.value.values.extensions, storage: target }
        });
        if (updated.isFail()) {
            return Result.fail(TenantNotSwitchedError.entryNotUpdated(tenantId, updated.error));
        }
        return Result.ok();
    }
}

export const TenantSwitch = Abstraction.createImplementation({
    implementation: TenantSwitchImpl,
    dependencies: [
        GetTenantByIdUseCase,
        GetCoreTenantUseCase,
        TenantStorages,
        MoveTargetChecker,
        TenantCatchUpRounds,
        ChangeTenantStorageUseCase,
        TenantCopyGuard,
        UpdateTenantUseCase
    ]
});
