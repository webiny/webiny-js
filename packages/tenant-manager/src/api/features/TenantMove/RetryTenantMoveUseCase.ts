import { Result } from "@webiny/feature/api";
import { TenantMoveNotLatestError } from "~/api/domain/errors.js";
import { TenantMoveNotRetryableError } from "~/api/domain/errors.js";
import { TenantMoveRunningError } from "~/api/domain/errors.js";
import type { TenantMove } from "~/api/domain/TenantMove.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { MoveTenantToStorageUseCase } from "./abstractions.js";
import { RetryTenantMoveUseCase as Abstraction } from "./abstractions.js";
import { TenantMoveMessages } from "./abstractions.js";
import { TenantMovesRepository } from "./abstractions.js";
import { TenantMoveTaskStarter } from "./abstractions.js";

class RetryTenantMoveUseCaseImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenantAccess: TenantAccess.Interface,
        private readonly moves: TenantMovesRepository.Interface,
        private readonly moveTenant: MoveTenantToStorageUseCase.Interface,
        private readonly taskStarter: TenantMoveTaskStarter.Interface,
        private readonly messages: TenantMoveMessages.Interface
    ) {}

    public async execute({ tenantId, moveId }: Abstraction.Input): Abstraction.Return {
        const access = await this.tenantAccess.canMoveTenants();
        if (access.isFail()) {
            return Result.fail(access.error);
        }
        const latest = await this.moves.getLatest(tenantId);
        if (latest.isFail()) {
            return Result.fail(latest.error);
        }
        const move = latest.value;
        if (move?.id !== moveId) {
            return Result.fail(new TenantMoveNotLatestError(tenantId));
        }
        if (!move.isFailed(new Date())) {
            return Result.fail(new TenantMoveNotRetryableError(tenantId));
        }
        return move.hasToBeCompleted()
            ? this.goOn(move)
            : this.moveTenant.execute({ tenantId, storage: move.target });
    }

    /* The tenant may run on its new storage already. */
    private async goOn(move: TenantMove): Abstraction.Return {
        const turn = move.turn.tryAgain(new Date());
        const changed = await this.moves.changeTurn(move, turn);
        if (changed.isFail()) {
            return Result.fail(changed.error);
        }
        if (!changed.value) {
            return Result.fail(new TenantMoveRunningError(move.tenantId));
        }
        const again = move.withTurn(turn).forgetFailure();
        // If this fails, the task only gives up earlier when something else goes wrong.
        await this.moves.save(again);
        this.messages.moveChanged(move, again);
        const started = await this.taskStarter.start(again);
        await this.messages.waitUntilSent();
        return started.map(() => again.describe(new Date()));
    }
}

export const RetryTenantMoveUseCase = Abstraction.createImplementation({
    implementation: RetryTenantMoveUseCaseImpl,
    dependencies: [
        TenantAccess,
        TenantMovesRepository,
        MoveTenantToStorageUseCase,
        TenantMoveTaskStarter,
        TenantMoveMessages
    ]
});
