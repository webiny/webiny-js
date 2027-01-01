import { Result } from "@webiny/feature/api";
import { TenantMoveNotCancelableError } from "~/api/domain/errors.js";
import { TenantMoveNotLatestError } from "~/api/domain/errors.js";
import { TenantAccess } from "../TenantAccess/abstractions.js";
import { CancelTenantMoveUseCase as Abstraction } from "./abstractions.js";
import { TenantMoveMessages } from "./abstractions.js";
import { TenantMovesRepository } from "./abstractions.js";

/* It can get further between the read and the write, and then the reason has to be the current one. */
const ATTEMPTS = 2;

class CancelTenantMoveUseCaseImpl implements Abstraction.Interface {
    public constructor(
        private readonly tenantAccess: TenantAccess.Interface,
        private readonly moves: TenantMovesRepository.Interface,
        private readonly messages: TenantMoveMessages.Interface
    ) {}

    public async execute({ tenantId, moveId }: Abstraction.Input): Abstraction.Return {
        const access = await this.tenantAccess.canMoveTenants();
        if (access.isFail()) {
            return Result.fail(access.error);
        }
        for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
            const latest = await this.moves.getLatest(tenantId);
            if (latest.isFail()) {
                return Result.fail(latest.error);
            }
            const move = latest.value;
            if (move?.id !== moveId) {
                return Result.fail(new TenantMoveNotLatestError(tenantId));
            }
            if (!move.turn.canBeCanceled()) {
                return Result.fail(
                    move.turn.isRunning()
                        ? TenantMoveNotCancelableError.switched(tenantId)
                        : TenantMoveNotCancelableError.ended(tenantId)
                );
            }
            const now = new Date();
            const turn = move.turn.cancel(now);
            const canceled = await this.moves.changeTurn(move, turn);
            if (canceled.isFail()) {
                return Result.fail(canceled.error);
            }
            if (canceled.value) {
                // Its task finds out before it changes anything else.
                const ended = move.withTurn(turn);
                this.messages.moveChanged(move, ended);
                await this.messages.waitUntilSent();
                return Result.ok(ended.describe(now));
            }
        }
        // Only an outdated read can still say that it's copying.
        return Result.fail(TenantMoveNotCancelableError.switched(tenantId));
    }
}

export const CancelTenantMoveUseCase = Abstraction.createImplementation({
    implementation: CancelTenantMoveUseCaseImpl,
    dependencies: [TenantAccess, TenantMovesRepository, TenantMoveMessages]
});
