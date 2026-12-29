import { Result } from "@webiny/feature/api";
import { CatchUpProgressRepository } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { TenantMoveNotFoundError } from "~/api/domain/errors.js";
import type { TenantMove } from "~/api/domain/TenantMove.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { GetTenantMoveUseCase as Abstraction } from "./abstractions.js";
import { TenantMovesRepository } from "./abstractions.js";

type CountResult = Promise<Result<number, CatchUpProgressRepository.Error>>;

class GetTenantMoveUseCaseImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenantAccess: TenantAccess.Interface,
        private readonly moves: TenantMovesRepository.Interface,
        private readonly progress: CatchUpProgressRepository.Interface
    ) {}

    public async execute(tenantId: string): Abstraction.Return {
        const access = await this.tenantAccess.canMoveTenants();
        if (access.isFail()) {
            return Result.fail(access.error);
        }
        const latest = await this.moves.getLatest(tenantId);
        if (latest.isFail()) {
            return Result.fail(latest.error);
        }
        const move = latest.value;
        if (!move) {
            return Result.fail(new TenantMoveNotFoundError(tenantId));
        }
        const waitingTasks = await this.countWaitingTasks(move);
        return waitingTasks.map(waitingTasks => ({
            move: move.describe(new Date()),
            waitingTasks
        }));
    }

    private async countWaitingTasks({ id, tenantId }: TenantMove): CountResult {
        const progress = await this.progress.get(tenantId);
        if (progress.isFail()) {
            return Result.fail(progress.error);
        }
        // Forgotten once nothing waits any more.
        if (progress.value?.copyId !== id) {
            return Result.ok(0);
        }
        return this.progress.countWaiting(progress.value);
    }
}

export const GetTenantMoveUseCase = Abstraction.createImplementation({
    implementation: GetTenantMoveUseCaseImpl,
    dependencies: [TenantAccess, TenantMovesRepository, CatchUpProgressRepository]
});
