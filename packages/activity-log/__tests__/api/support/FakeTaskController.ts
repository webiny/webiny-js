import { vi } from "vitest";

export interface FakeTaskControllerOptions {
    aborted?: boolean;
    /** How many timeout checks answer "not yet" before the run is out of time. */
    timeoutAfter?: number;
}

/**
 * What a task handler is run with: the runtime it asks about time, and the responses it returns,
 * each kept so a test can assert which one ended the run.
 */
export class FakeTaskController {
    readonly calls = {
        done: vi.fn((message?: string, output?: unknown) => ({ kind: "done", message, output })),
        continue: vi.fn((input: unknown) => ({ kind: "continue", input })),
        error: vi.fn((error: unknown) => ({ kind: "error", error })),
        aborted: vi.fn(() => ({ kind: "aborted" }))
    };

    private timeoutChecks = 0;

    constructor(private readonly options: FakeTaskControllerOptions = {}) {}

    get controller(): never {
        const runtime = {
            isAborted: () => this.options.aborted === true,
            isCloseToTimeout: () => {
                this.timeoutChecks++;
                if (this.options.timeoutAfter === undefined) {
                    return false;
                }
                return this.timeoutChecks > this.options.timeoutAfter;
            }
        };

        return { runtime, response: this.calls } as never;
    }

    /** The message the run finished with, when it finished as done. */
    doneMessage(): string | undefined {
        return this.calls.done.mock.calls[0]?.[0];
    }
}
