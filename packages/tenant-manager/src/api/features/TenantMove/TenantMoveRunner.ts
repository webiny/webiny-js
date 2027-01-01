import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { TenantMoveFailedError } from "~/api/domain/errors.js";
import { TenantMovePartFailedError } from "~/api/domain/errors.js";
import { TenantMovePersistenceError } from "~/api/domain/errors.js";
import { TenantMoveSupersededError } from "~/api/domain/errors.js";
import { TenantCatchingUp } from "./abstractions.js";
import { TenantCopying } from "./abstractions.js";
import { TenantMoveMessages } from "./abstractions.js";
import { TenantMovesRepository } from "./abstractions.js";
import { TenantMoveRunner as Abstraction } from "./abstractions.js";
import type { TenantMoveOutcome } from "./abstractions.js";
import { TenantSwitch } from "./abstractions.js";
import { OngoingMove } from "./OngoingMove.js";

type PartError = TenantCopying.Error | TenantSwitch.Error | TenantCatchingUp.Error;

const READ_AGAIN_AFTER_SECONDS = 2;
const TRY_AGAIN_AFTER_SECONDS = 60;

class TenantMoveRunnerImpl implements Abstraction.Interface {
    public constructor(
        private readonly moves: TenantMovesRepository.Interface,
        private readonly copying: TenantCopying.Interface,
        private readonly tenantSwitch: TenantSwitch.Interface,
        private readonly catchingUp: TenantCatchingUp.Interface,
        private readonly messages: TenantMoveMessages.Interface,
        private readonly logger: Logger.Interface
    ) {}

    public async run({ run, shouldPause }: Abstraction.Params): Abstraction.Return {
        const found = await this.moves.findRun(run);
        if (found.isFail()) {
            const { tenantId, moveId } = run;
            return this.waitForStore({ error: found.error, tenant: tenantId, move: moveId });
        }
        if (found.value.status !== "current") {
            return found.value.status === "outdated"
                ? Result.ok({ status: "waiting", seconds: READ_AGAIN_AFTER_SECONDS })
                : Result.ok({ status: "ended" });
        }

        const move = new OngoingMove(this.moves, this.messages, found.value.move);
        const outcome = await this.goOn(move, shouldPause);
        const ran = outcome.isFail()
            ? await this.recover(move, outcome.error)
            : Result.ok(outcome.value);
        await this.messages.waitUntilSent();
        return ran;
    }

    private async goOn(
        move: OngoingMove,
        shouldPause: Abstraction.Params["shouldPause"]
    ): Promise<Result<TenantMoveOutcome, PartError>> {
        switch (move.current.turn.phase) {
            case "copying": {
                const copied = await this.copying.run(move, shouldPause);
                if (copied.isFail()) {
                    return Result.fail(copied.error);
                }
                if (copied.value === "ready") {
                    // At once: who has access was compared only a moment ago.
                    const switched = await this.tenantSwitch.run(move);
                    if (switched.isFail()) {
                        return Result.fail(switched.error);
                    }
                }
                // The next run sees the tenant on its new storage from the start.
                return Result.ok({ status: "paused" });
            }
            case "switching": {
                const resumed = await this.tenantSwitch.resume(move);
                return resumed.isFail()
                    ? Result.fail(resumed.error)
                    : Result.ok({ status: "paused" });
            }
            default: {
                return this.catchingUp.run(move, shouldPause);
            }
        }
    }

    private async recover(move: OngoingMove, partError: PartError): Abstraction.Return {
        const { id, tenantId } = move.current;
        // Whoever reads about it should see what went wrong, not that a part of the move did.
        const error =
            partError instanceof TenantMovePartFailedError ? partError.data.error : partError;
        const details = { error, tenant: tenantId, move: id };
        if (partError instanceof TenantMoveSupersededError) {
            return this.stop(details);
        }
        try {
            if (move.current.canTryAgainByItself(partError)) {
                await move.save(move => move.noteFailedTry());
                this.logger.warn(details, "A tenant's move can't go on right now. Trying again.");
                return Result.ok({ status: "waiting", seconds: TRY_AGAIN_AFTER_SECONDS });
            }
            await move.end("failed", move => move.fail(error, new Date()));
        } catch (saveError) {
            if (saveError instanceof TenantMoveSupersededError) {
                return this.stop(details);
            }
            if (saveError instanceof TenantMovePersistenceError) {
                return this.waitForStore({ ...details, saveError });
            }
            // It shows as stopped once it has saved nothing for a while.
            this.logger.error(
                { ...details, error: saveError },
                "Could not save that the move of a tenant failed."
            );
        }
        this.logger.error(details, "Could not move a tenant to another storage.");
        return Result.fail(new TenantMoveFailedError(error));
    }

    /*
     * Root's store can't be reached, so nothing can be saved, not even a failed try. The task's number of
     * runs is the limit then. Ending it instead would cost the move its whole copy.
     */
    private waitForStore(details: object): Awaited<Abstraction.Return> {
        this.logger.warn(details, "Could not read or save a tenant's move. Trying again.");
        return Result.ok({ status: "waiting", seconds: TRY_AGAIN_AFTER_SECONDS });
    }

    private stop(details: object): Awaited<Abstraction.Return> {
        this.logger.info(details, "Stopped a run of a tenant's move that may no longer go on.");
        return Result.ok({ status: "ended" });
    }
}

export const TenantMoveRunner = Abstraction.createImplementation({
    implementation: TenantMoveRunnerImpl,
    dependencies: [
        TenantMovesRepository,
        TenantCopying,
        TenantSwitch,
        TenantCatchingUp,
        TenantMoveMessages,
        Logger
    ]
});
