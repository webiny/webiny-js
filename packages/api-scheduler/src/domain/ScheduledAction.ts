import type { IScheduledAction } from "~/shared/abstractions.js";

/* Timers fire slightly early or late. */
const EARLY_TOLERANCE_MS = 1000;

type StoredScheduledAction = Pick<IScheduledAction, "scheduledFor" | "savedOn">;

/* A scheduled action as one storage has it. */
export class ScheduledAction {
    private constructor(private readonly stored: StoredScheduledAction) {}

    static fromStored(stored: StoredScheduledAction): ScheduledAction {
        return new ScheduledAction(stored);
    }

    get scheduledFor(): Date {
        return this.stored.scheduledFor;
    }

    get savedOn(): Date {
        return this.stored.savedOn;
    }

    isDueOn(time: Date): boolean {
        return this.scheduledFor.getTime() === time.getTime();
    }

    /* Whether it's due later than the time a schedule fired for: that schedule is outdated then. */
    isPostponedFrom(time: Date): boolean {
        return this.scheduledFor.getTime() > time.getTime() + EARLY_TOLERANCE_MS;
    }

    /* Whether the same action was changed on another storage after this one was saved. A copy keeps the time. */
    isOlderThan(other: ScheduledAction): boolean {
        return this.savedOn.getTime() < other.savedOn.getTime();
    }
}
