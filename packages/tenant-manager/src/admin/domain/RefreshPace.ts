/*
 * When the copies may be asked for again. After each failed round the wait doubles, up to a minute, so
 * that an API in trouble isn't asked more than it has to be.
 */
export class RefreshPace {
    static readonly NORMAL_MS = 3000;
    private static readonly LONGEST_MS = 60_000;

    private constructor(
        private readonly waitMs: number,
        private readonly nextAt: number
    ) {}

    static start(): RefreshPace {
        return new RefreshPace(RefreshPace.NORMAL_MS, 0);
    }

    allowsAt(now: number): boolean {
        return now >= this.nextAt;
    }

    slowDown(now: number): RefreshPace {
        const waitMs = Math.min(this.waitMs * 2, RefreshPace.LONGEST_MS);
        return new RefreshPace(waitMs, now + waitMs);
    }

    /* Asking again wouldn't help. */
    stop(): RefreshPace {
        return new RefreshPace(this.waitMs, Infinity);
    }
}
