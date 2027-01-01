import { RefreshDemand } from "~/admin/domain/RefreshDemand.js";
import { RefreshPace } from "~/admin/domain/RefreshPace.js";
import type { RefreshIntervals } from "~/admin/domain/RefreshPace.js";
import type { LiveUpdates } from "~/admin/LiveUpdates/abstractions.js";

/*
 * - `done`: ask again after the normal wait.
 * - `failed`: ask again, but less and less often until it works.
 * - `refused`: don't ask again.
 */
export type RefreshOutcome = "done" | "failed" | "refused";

export interface RefreshRequest {
    /* Also what isn't known to be changing. */
    everything: boolean;
    /* Once it says so, the outcome no longer matters. */
    isStopped: () => boolean;
}

interface RepeatedRefreshOptions extends RefreshIntervals {
    /* Answers `null` when there is nothing to ask for right now. */
    refresh(request: RefreshRequest): Promise<RefreshOutcome> | null;
    liveUpdates: LiveUpdates.Interface;
    /* By the action of a message, what it's a reason to read. */
    messages: Record<string, RefreshDemand>;
}

/*
 * Reads something from the API, one read at a time, from `start` until `stop`: when a message says that it
 * changed, when the person comes back to the page, when the websocket connects again, and by itself every
 * now and then. Nobody sees a hidden page, which reads as soon as it's shown again.
 */
export class RepeatedRefresh {
    private timer: ReturnType<typeof setInterval> | null = null;
    private stopListening: () => void = () => undefined;
    private pace: RefreshPace;
    /* To be read as soon as possible. */
    private wanted: RefreshDemand | null = null;
    /* To be read from then on. */
    private followUp: RefreshDemand | null = null;
    private followUpAt = 0;
    private reading: RefreshDemand | null = null;
    /* Tells a read that was still going on at `stop` from the ones after it. */
    private generation = 0;

    constructor(private readonly options: RepeatedRefreshOptions) {
        this.pace = RefreshPace.start(options);
    }

    /* `later`: what it reads is known already, so the first read is after the normal wait. */
    start(firstRead: "now" | "later" = "now"): void {
        if (this.timer) {
            return;
        }
        this.timer = setInterval(() => this.readIfDue(), this.options.everyMs);
        this.stopListening = this.listen();
        if (firstRead === "now") {
            this.run();
        }
    }

    stop(): void {
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = null;
        }
        this.stopListening();
        this.stopListening = () => undefined;
        this.generation++;
        this.wanted = null;
        this.followUp = null;
        this.reading = null;
        this.pace = RefreshPace.start(this.options);
    }

    /* What is changing, as soon as possible: after the read that's going on, or the wait after a failure. */
    run(): void {
        this.want(RefreshDemand.ofChanges());
    }

    private listen(): () => void {
        const comeBack = () => this.comeBack();
        window.addEventListener("focus", comeBack);
        document.addEventListener("visibilitychange", comeBack);
        const unsubscribe = this.options.liveUpdates.subscribe({
            onMessage: action => this.hear(action),
            onConnected: () => this.want(RefreshDemand.ofEverything())
        });
        return () => {
            window.removeEventListener("focus", comeBack);
            document.removeEventListener("visibilitychange", comeBack);
            unsubscribe();
        };
    }

    /* A browser can say it twice: that the page is visible, and that its window has the focus. */
    private comeBack(): void {
        if (!document.hidden && !this.reading?.everything) {
            this.want(RefreshDemand.ofEverything());
        }
    }

    private hear(action: string): void {
        const demand = this.options.messages[action];
        if (demand) {
            this.want(demand);
        }
    }

    private want(demand: RefreshDemand): void {
        if (!this.timer) {
            return;
        }
        this.wanted = demand.and(this.wanted);
        this.readIfDue();
    }

    private readIfDue(): void {
        const now = Date.now();
        if (!this.timer || this.reading || document.hidden) {
            return;
        }
        const dueFollowUp = this.isFollowUpDue(now) ? this.followUp : null;
        const isAskedFor = [this.wanted, dueFollowUp].some(
            demand => demand !== null && this.pace.allows(demand, now)
        );
        if (isAskedFor || this.pace.isDueAt(now, this.options.liveUpdates.isConnected())) {
            this.read(now);
        }
    }

    private isFollowUpDue(now: number): boolean {
        return this.followUp !== null && now >= this.followUpAt;
    }

    private async read(startedAt: number): Promise<void> {
        const wanted = this.wanted ?? RefreshDemand.ofChanges();
        let demand = wanted;
        if (this.isFollowUpDue(startedAt)) {
            demand = wanted.and(this.followUp);
            this.followUp = null;
        }
        this.wanted = null;
        const generation = this.generation;
        const isStopped = () => generation !== this.generation;
        const refresh = this.options.refresh({ everything: demand.everything, isStopped });
        if (!refresh) {
            return;
        }
        this.reading = demand;
        const outcome = await refresh;
        if (isStopped()) {
            return;
        }
        this.reading = null;
        switch (outcome) {
            case "failed":
                this.wanted = demand.and(this.wanted);
                this.pace = this.pace.slowDown(Date.now());
                break;
            case "refused":
                this.pace = this.pace.stop();
                break;
            default:
                this.pace = this.pace.rest(startedAt);
                this.planFollowUp(wanted.getFollowUp(), startedAt);
        }
        if (this.wanted) {
            this.readIfDue();
        }
    }

    /* Together with the one that's planned already, so that steady news doesn't put it off forever. */
    private planFollowUp(followUp: RefreshDemand | null, startedAt: number): void {
        if (!followUp) {
            return;
        }
        if (!this.followUp) {
            this.followUpAt = startedAt + this.options.everyMs;
        }
        this.followUp = followUp.and(this.followUp);
    }
}
