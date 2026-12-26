import { Scheduler } from "./abstractions.js";

class TimeoutSchedulerImpl implements Scheduler.Interface {
    schedule(delayMs: number, callback: () => void): Scheduler.Task {
        const handle = setTimeout(callback, delayMs);
        return {
            cancel: () => clearTimeout(handle)
        };
    }
}

export const TimeoutScheduler = Scheduler.createImplementation({
    implementation: TimeoutSchedulerImpl,
    dependencies: []
});
