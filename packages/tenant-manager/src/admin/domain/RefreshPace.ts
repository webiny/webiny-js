import type { RefreshDemand } from "./RefreshDemand.js";

export interface RefreshIntervals {
    /* While nobody tells the page about changes. */
    everyMs: number;
    /* While the API does, over the websocket: only in case a message was lost. */
    restMs: number;
}

/*
 * When the API may be asked again. After each failed round the wait doubles, up to a minute, so
 * that an API in trouble isn't asked more than it has to be.
 */
export class RefreshPace {
    private static readonly LONGEST_MS = 60_000;

    private constructor(
        private readonly intervals: RefreshIntervals,
        private readonly waitMs: number,
        private readonly nextAt: number,
        /* When the last read that worked started. */
        private readonly readAt: number
    ) {}

    static start(intervals: RefreshIntervals): RefreshPace {
        return new RefreshPace(intervals, intervals.everyMs, 0, -Infinity);
    }

    /* Whether it may be asked for this. */
    allows(demand: RefreshDemand, now: number): boolean {
        const { everyMs } = this.intervals;
        return now >= this.nextAt && (!demand.canWait || now >= this.readAt + everyMs);
    }

    /* Whether it's time to ask without a reason to. */
    isDueAt(now: number, hearsOfChanges: boolean): boolean {
        const { restMs } = this.intervals;
        return now >= this.nextAt && (!hearsOfChanges || now >= this.readAt + restMs);
    }

    /* After a read that worked. */
    rest(startedAt: number): RefreshPace {
        return new RefreshPace(this.intervals, this.intervals.everyMs, 0, startedAt);
    }

    slowDown(now: number): RefreshPace {
        const waitMs = Math.min(this.waitMs * 2, RefreshPace.LONGEST_MS);
        return new RefreshPace(this.intervals, waitMs, now + waitMs, -Infinity);
    }

    /* Asking again wouldn't help. */
    stop(): RefreshPace {
        return new RefreshPace(this.intervals, this.waitMs, Infinity, this.readAt);
    }
}
