import type { Scheduler } from "../abstractions.js";

interface FakeTask {
    at: number;
    callback: () => void;
    cancelled: boolean;
}

const flushPromises = () => new Promise(resolve => setTimeout(resolve, 0));

// A virtual clock: nothing runs until the test advances it.
export class FakeScheduler implements Scheduler.Interface {
    private now = 0;
    private tasks: FakeTask[] = [];

    schedule(delayMs: number, callback: () => void): Scheduler.Task {
        const task: FakeTask = { at: this.now + delayMs, callback, cancelled: false };
        this.tasks.push(task);
        return {
            cancel: () => {
                task.cancelled = true;
            }
        };
    }

    // The delays of the tasks still waiting, in the order they were scheduled.
    get pendingDelays(): number[] {
        return this.pending.map(task => task.at - this.now);
    }

    get pendingCount(): number {
        return this.pending.length;
    }

    /**
     * Moves the clock forward, running each task that falls due on the way, and lets the probe
     * answers that follow from it settle before moving on.
     */
    async advance(ms: number): Promise<void> {
        const target = this.now + ms;
        await flushPromises();

        for (;;) {
            const due = this.pending
                .filter(task => task.at <= target)
                .sort((a, b) => a.at - b.at)[0];
            if (!due) {
                break;
            }
            this.now = due.at;
            due.cancelled = true;
            due.callback();
            await flushPromises();
        }
        this.now = target;
    }

    private get pending(): FakeTask[] {
        this.tasks = this.tasks.filter(task => !task.cancelled);
        return this.tasks;
    }
}
