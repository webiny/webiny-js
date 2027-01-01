import { Result } from "@webiny/feature/api";
import { GetTenantByIdUseCase as GetCoreTenantUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantStorages } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantMoveNotFinishedError } from "~/api/domain/errors.js";
import { TenantMoveRunningError } from "~/api/domain/errors.js";
import { TenantNotMovableError } from "~/api/domain/errors.js";
import { TenantMove } from "~/api/domain/TenantMove.js";
import type { NewTenantMove } from "~/api/domain/TenantMove.js";
import { TenantMoveSource } from "~/api/domain/TenantMoveSource.js";
import { GetTenantByIdUseCase } from "../GetTenantById/abstractions.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { MoveTargetChecker } from "./abstractions.js";
import { MoveTenantToStorageUseCase as Abstraction } from "./abstractions.js";
import { TenantMoveMessages } from "./abstractions.js";
import { TenantMovesRepository } from "./abstractions.js";
import { TenantMoveTaskStarter } from "./abstractions.js";

class MoveTenantToStorageUseCaseImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenantAccess: TenantAccess.Interface,
        private readonly getTenantEntry: GetTenantByIdUseCase.Interface,
        private readonly getCoreTenant: GetCoreTenantUseCase.Interface,
        private readonly storages: TenantStorages.Interface,
        private readonly targetChecker: MoveTargetChecker.Interface,
        private readonly moves: TenantMovesRepository.Interface,
        private readonly taskStarter: TenantMoveTaskStarter.Interface,
        private readonly messages: TenantMoveMessages.Interface
    ) {}

    public async execute({ tenantId, storage }: Abstraction.Input): Abstraction.Return {
        const access = await this.tenantAccess.canMoveTenants();
        if (access.isFail()) {
            return Result.fail(access.error);
        }
        const entry = await this.getTenantEntry.execute(tenantId);
        if (entry.isFail()) {
            return Result.fail(entry.error);
        }
        const { id } = entry.value;
        if (entry.value.isRoot()) {
            return Result.fail(TenantNotMovableError.root(id));
        }
        if (!entry.value.isMovable()) {
            return Result.fail(TenantNotMovableError.notInstalled(id));
        }
        const tenant = await this.getCoreTenant.execute(id);
        if (tenant.isFail()) {
            return Result.fail(TenantNotMovableError.notInstalled(id));
        }
        const source = this.storages.forTenant(tenant.value).toString();
        const declaredSource = this.storages.get(source);
        if (!declaredSource) {
            return Result.fail(TenantNotMovableError.storageNotConfigured(id, source));
        }
        if (!TenantMoveSource.from(declaredSource).isAccepted()) {
            return Result.fail(TenantNotMovableError.storageNotSupported(id, source));
        }
        const target = await this.targetChecker.check(tenant.value, storage);
        if (target.isFail()) {
            return Result.fail(target.error);
        }
        return this.start({ tenantId: id, source, target: storage });
    }

    private async start(newMove: NewTenantMove): Abstraction.Return {
        const { tenantId } = newMove;
        const latest = await this.moves.getLatest(tenantId);
        if (latest.isFail()) {
            return Result.fail(latest.error);
        }
        const now = new Date();
        if (latest.value?.isRunning(now)) {
            return Result.fail(new TenantMoveRunningError(tenantId));
        }
        if (latest.value?.hasToBeCompleted()) {
            return Result.fail(new TenantMoveNotFinishedError(tenantId));
        }

        const move = TenantMove.start(newMove, now);
        const isLatest = await this.moves.start(move, latest.value);
        if (isLatest.isFail()) {
            return Result.fail(isLatest.error);
        }
        if (!isLatest.value) {
            return Result.fail(new TenantMoveRunningError(tenantId));
        }
        this.messages.moveChanged(null, move);
        const started = await this.taskStarter.start(move);
        await this.messages.waitUntilSent();
        return started.map(() => move.describe(now));
    }
}

export const MoveTenantToStorageUseCase = Abstraction.createImplementation({
    implementation: MoveTenantToStorageUseCaseImpl,
    dependencies: [
        TenantAccess,
        GetTenantByIdUseCase,
        GetCoreTenantUseCase,
        TenantStorages,
        MoveTargetChecker,
        TenantMovesRepository,
        TenantMoveTaskStarter,
        TenantMoveMessages
    ]
});
