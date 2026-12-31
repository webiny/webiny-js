import { RefreshPace } from "~/admin/domain/RefreshPace.js";

/*
 * - `done`: ask again after the normal wait.
 * - `failed`: ask again, but less and less often until it works.
 * - `refused`: don't ask again.
 */
export type RefreshOutcome = "done" | "failed" | "refused";

/*
 * Answers `null` when there is nothing to ask for right now. Once `isStopped` says so, its outcome no
 * longer matters.
 */
type Refresh = (isStopped: () => boolean) => Promise<RefreshOutcome> | null;

/* Reads something from the API again and again, one read at a time, from `start` until `stop`. */
export class RepeatedRefresh {
    private timer: ReturnType<typeof setInterval> | null = null;
    private pace: RefreshPace;
    private refreshing = false;
    /* Tells a read that was still going on at `stop` from the ones after it. */
    private generation = 0;

    constructor(
        private readonly refresh: Refresh,
        private readonly everyMs = RefreshPace.NORMAL_MS
    ) {
        this.pace = RefreshPace.start(everyMs);
    }

    /* `later`: what it reads is known already, so the first read is after the normal wait, or at `run`. */
    start(firstRead: "now" | "later" = "now"): void {
        if (this.timer) {
            return;
        }
        this.timer = setInterval(() => this.run(), this.everyMs);
        if (firstRead === "now") {
            this.run();
        }
    }

    stop(): void {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        this.generation++;
        this.refreshing = false;
        this.pace = RefreshPace.start(this.everyMs);
    }

    /* At once, unless it's reading already or has to wait after a failure. */
    async run(): Promise<void> {
        if (this.refreshing || !this.timer || !this.pace.allowsAt(Date.now())) {
            return;
        }
        const generation = this.generation;
        const isStopped = () => generation !== this.generation;
        const refresh = this.refresh(isStopped);
        if (!refresh) {
            return;
        }
        this.refreshing = true;
        const outcome = await refresh;
        if (!isStopped()) {
            this.refreshing = false;
            this.pace = this.paceAfter(outcome);
        }
    }

    private paceAfter(outcome: RefreshOutcome): RefreshPace {
        switch (outcome) {
            case "failed":
                return this.pace.slowDown(Date.now());
            case "refused":
                return this.pace.stop();
            default:
                return RefreshPace.start(this.everyMs);
        }
    }
}
