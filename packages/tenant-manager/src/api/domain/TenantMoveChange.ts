import type { DataSyncStatus } from "~/shared/DataSyncRecord.js";
import { DataSync } from "./DataSync.js";
import type { TenantMove } from "./TenantMove.js";

/* What one change of a move means to the people who have it on their screen. */
export class TenantMoveChange {
    private constructor(
        private readonly before: TenantMove | null,
        private readonly after: TenantMove,
        private readonly now: Date
    ) {}

    /* `before` is `null` for a new move. */
    static between(before: TenantMove | null, after: TenantMove, now: Date): TenantMoveChange {
        return new TenantMoveChange(before, after, now);
    }

    /* Whoever knew the move didn't count on hearing of it again. */
    isStart(): boolean {
        const wasRunning = this.before?.isRunning(this.now) ?? false;
        return !wasRunning && this.after.isRunning(this.now);
    }

    /* Only more of the same, such as another copied part, and not another step, round or outcome. */
    isOnlyProgress(): boolean {
        return this.before !== null && this.after.isAtSameStageAs(this.before, this.now);
    }

    /* Whether the people in the tenant have to be told something else now. */
    isOfDataSync(): boolean {
        return this.dataSyncOf(this.before) !== this.dataSyncOf(this.after);
    }

    private dataSyncOf(move: TenantMove | null): DataSyncStatus | null {
        return move?.isSwitched ? DataSync.of(move).describe(this.now).status : null;
    }
}
