import type { TenantMoveRecord } from "~/shared/TenantMoveRecord.js";
import { TenantMove } from "./TenantMove.js";
import type { TenantMoveSummary } from "./TenantMove.js";

/* What only somebody who follows one move needs to know. */
export type FollowedMoveRecord = TenantMoveSummary &
    Pick<TenantMoveRecord, "report" | "rounds" | "conflicts">;

export interface FollowedMoveData {
    move: FollowedMoveRecord;
    /* The tenant's background tasks that wait until what they did on the old storage has arrived. */
    waitingTasks: number;
    /* `null` before the first round after the switch, and once the move is finished. */
    catchesUpUntil: string | null;
}

interface NumberedRound {
    number: number;
    startedOn: string;
    changes: TenantMoveRecord["rounds"][number]["changes"];
}

/* A tenant's latest move with everything there is to know about it, as it was when it was last read. */
export class FollowedMove {
    private constructor(private readonly data: FollowedMoveData) {}

    static from(data: FollowedMoveData): FollowedMove {
        return new FollowedMove(data);
    }

    get waitingTasks(): number {
        return this.data.waitingTasks;
    }

    get catchesUpUntil(): string | null {
        return this.data.catchesUpUntil;
    }

    /* All its rounds, also the ones that are no longer listed. */
    get roundCount(): number {
        return this.data.move.roundCount;
    }

    get report(): FollowedMoveRecord["report"] {
        return this.data.move.report;
    }

    get conflicts(): FollowedMoveRecord["conflicts"] {
        return this.data.move.conflicts;
    }

    isAbout(move: TenantMove): boolean {
        return this.data.move.id === move.id;
    }

    /* Whether reading it again can say more: it goes on, or it went on since this was read. */
    isBehind(move: TenantMove): boolean {
        return (
            !this.isAbout(move) || move.isRunning() || TenantMove.from(this.data.move).isRunning()
        );
    }

    /* Until then it goes on catching up in any case. */
    isBeforeCatchUpDeadline(now: number): boolean {
        const { catchesUpUntil } = this.data;
        return catchesUpUntil !== null && now < Date.parse(catchesUpUntil);
    }

    hasUnlistedRounds(): boolean {
        return this.roundCount > this.data.move.rounds.length;
    }

    /* The latest one first. Only the last rounds are known, so the oldest can have any number. */
    listRounds(): NumberedRound[] {
        const { rounds } = this.data.move;
        const before = this.roundCount - rounds.length;
        return rounds
            .map(({ startedOn, changes }, index) => ({
                number: before + index + 1,
                startedOn,
                changes
            }))
            .reverse();
    }
}
