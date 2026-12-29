import type { IScheduledAction } from "~/shared/abstractions.js";

type StoredScheduledAction = Pick<IScheduledAction, "scheduledFor" | "savedOn">;

/* A scheduled action as one storage has it. */
export class ScheduledAction {
    private constructor(private readonly stored: StoredScheduledAction) {}

    static fromStored(stored: StoredScheduledAction): ScheduledAction {
        return new ScheduledAction(stored);
    }

    get savedOn(): Date {
        return this.stored.savedOn;
    }

    isDueOn(time: Date): boolean {
        return this.stored.scheduledFor.getTime() === time.getTime();
    }

    /* Whether the same action was changed on another storage after this one was saved. A copy keeps the time. */
    isOlderThan(other: ScheduledAction): boolean {
        return this.savedOn.getTime() < other.savedOn.getTime();
    }
}
