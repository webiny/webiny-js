import { Result } from "@webiny/feature/api";
import { GetTenantByIdUseCase } from "@webiny/api-core/exports/api/tenancy.js";
import { TenantCatchUpRounds } from "@webiny/api-core/features/tenancy/TenantCatchUpRounds/index.js";
import { TenantMovePartFailedError } from "~/api/domain/errors.js";
import { TenantNotFoundError } from "~/api/domain/errors.js";
import { TenantCatchingUp as Abstraction } from "./abstractions.js";
import type { OngoingMove } from "./OngoingMove.js";

type ShouldPause = () => boolean;

class TenantCatchingUpImpl implements Abstraction.Interface {
    public constructor(
        private readonly rounds: TenantCatchUpRounds.Interface,
        private readonly getTenantById: GetTenantByIdUseCase.Interface
    ) {}

    public async run(move: OngoingMove, shouldPause: ShouldPause): Abstraction.Return {
        try {
            return await this.catchUp(move, shouldPause);
        } catch (error) {
            return Result.fail(TenantMovePartFailedError.from(error as Error));
        }
    }

    private async catchUp(move: OngoingMove, shouldPause: ShouldPause): Abstraction.Return {
        const { id: copyId, tenantId } = move.current;
        const tenant = await this.getTenantById.execute(tenantId);
        if (tenant.isFail()) {
            return Result.fail(new TenantNotFoundError(tenantId));
        }
        await move.showItRuns();

        const ran = await this.rounds.run({
            tenant: tenant.value,
            copyId,
            beforeChange: () => move.assertCurrent(),
            afterBatch: async () => {
                await move.showItGotFurther();
                return shouldPause() ? "stop" : "continue";
            }
        });
        if (ran.isFail()) {
            return Result.fail(TenantMovePartFailedError.fromResult(ran.error));
        }
        const outcome = ran.value;
        if (outcome.status === "paused") {
            return Result.ok(outcome);
        }

        const { report } = outcome;
        if (report) {
            await move.save(move => move.addRound(report).forgetFailure());
        }
        if (outcome.status === "waiting") {
            return Result.ok({ status: "waiting", seconds: outcome.seconds });
        }
        await move.end("finished", move => move.finish(new Date()));
        return Result.ok({ status: "ended" });
    }
}

export const TenantCatchingUp = Abstraction.createImplementation({
    implementation: TenantCatchingUpImpl,
    dependencies: [TenantCatchUpRounds, GetTenantByIdUseCase]
});
