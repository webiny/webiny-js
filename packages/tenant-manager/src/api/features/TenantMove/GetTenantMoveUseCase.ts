import { Result } from "@webiny/feature/api";
import { CatchUpProgressRepository } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { TenantMoveNotFoundError } from "~/api/domain/errors.js";
import type { TenantMove } from "~/api/domain/TenantMove.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { GetTenantMoveUseCase as Abstraction } from "./abstractions.js";
import { TenantMovesRepository } from "./abstractions.js";

type CatchingUp = Pick<Abstraction.FollowedMove, "waitingTasks" | "catchesUpUntil">;
type CatchingUpResult = Promise<Result<CatchingUp, CatchUpProgressRepository.Error>>;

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
        const catchingUp = await this.getCatchingUp(move);
        return catchingUp.map(catchingUp => ({ move: move.describe(new Date()), ...catchingUp }));
    }

    private async getCatchingUp({ id, tenantId }: TenantMove): CatchingUpResult {
        const found = await this.progress.get(tenantId);
        if (found.isFail()) {
            return Result.fail(found.error);
        }
        const progress = found.value;
        // Forgotten once nothing waits any more.
        if (progress?.copyId !== id) {
            return Result.ok({ waitingTasks: 0, catchesUpUntil: null });
        }
        const catchesUpUntil = progress.oldRunsEndOn?.toISOString() ?? null;
        const waiting = await this.progress.countWaiting(progress);
        return waiting.map(waitingTasks => ({ waitingTasks, catchesUpUntil }));
    }
}

export const GetTenantMoveUseCase = Abstraction.createImplementation({
    implementation: GetTenantMoveUseCaseImpl,
    dependencies: [TenantAccess, TenantMovesRepository, CatchUpProgressRepository]
});
