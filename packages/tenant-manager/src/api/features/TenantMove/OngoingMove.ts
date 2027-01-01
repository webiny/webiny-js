import type { Result } from "@webiny/feature/api";
import { TenantMoveSupersededError } from "~/api/domain/errors.js";
import type { TenantMove } from "~/api/domain/TenantMove.js";
import type { TenantMovePhase } from "~/api/domain/TenantMoveTurn.js";
import type { TenantMoveMessages } from "./abstractions.js";
import type { TenantMovesRepository } from "./abstractions.js";

type Change = (move: TenantMove) => TenantMove;

/*
 * A move in the hands of its task: what it is now, and the only way to change what is saved of it. All of
 * it throws, because only that ends a copy where it is: a `TenantMoveSupersededError` once this run may
 * no longer go on. Open pages are told about every change.
 */
export class OngoingMove {
    public constructor(
        private readonly moves: TenantMovesRepository.Interface,
        private readonly messages: TenantMoveMessages.Interface,
        private move: TenantMove
    ) {}

    public get current(): TenantMove {
        return this.move;
    }

    /* Run it right before every change to a storage. */
    public async assertCurrent(): Promise<void> {
        this.assertHolds(await this.moves.hasTurn(this.move));
    }

    public async save(change: Change = move => move): Promise<void> {
        // A run that was frozen for a while must not overwrite what the one after it has saved.
        await this.assertCurrent();
        const changed = change(this.move);
        this.assertHolds(await this.moves.save(changed));
        this.become(changed);
    }

    /* For work that saves its own progress. */
    public async showItRuns(): Promise<void> {
        if (this.move.needsSignOfLife(new Date())) {
            await this.save();
        }
    }

    /* The same, once the work got further. */
    public async showItGotFurther(): Promise<void> {
        if (this.move.hasFailedTries()) {
            await this.save(move => move.forgetFailure());
            return;
        }
        await this.showItRuns();
    }

    public async enterPhase(phase: Exclude<TenantMovePhase, "canceled">): Promise<void> {
        const turn = this.move.turn.to(phase);
        this.assertHolds(await this.moves.changeTurn(this.move, turn));
        this.become(this.move.withTurn(turn));
    }

    /* `change` first: whoever sees that the move has ended must also find out how. */
    public async end(phase: "finished" | "failed", change: Change): Promise<void> {
        await this.save(change);
        await this.enterPhase(phase);
    }

    private become(changed: TenantMove): void {
        const before = this.move;
        this.move = changed;
        this.messages.moveChanged(before, changed);
    }

    private assertHolds(result: Result<boolean, TenantMovesRepository.Error>): void {
        if (result.isFail()) {
            throw result.error;
        }
        if (!result.value) {
            throw new TenantMoveSupersededError(this.move.id);
        }
    }
}
