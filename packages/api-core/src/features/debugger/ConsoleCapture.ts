import { AsyncLocalStorage } from "node:async_hooks";
import { createImplementation } from "@webiny/feature/api";
import { ConsoleCapture as ConsoleCaptureAbstraction } from "./abstractions.js";
import type { Debugger } from "./abstractions.js";
import { BuildParams } from "~/features/buildParams/index.js";

export const CONSOLE_NAMESPACE = "core.console";

const CONSOLE_METHODS = ["debug", "error", "info", "log", "warn"] as const;

type ConsoleMethod = (typeof CONSOLE_METHODS)[number];

/**
 * `console` is one global object, but a debug session belongs to one request. On a long-running
 * server, requests run concurrently, so the session a call belongs to is looked up in the async
 * context it was made from, never in shared state.
 *
 * Registered as a singleton: the console is wrapped once, by the first request that runs.
 */
export class ConsoleCaptureImpl implements ConsoleCaptureAbstraction.Interface {
    private readonly storage = new AsyncLocalStorage<Debugger.Interface>();
    private installed = false;

    /**
     * Set while a call is being captured. If the debugger itself writes to the console, that call
     * must not be captured again.
     */
    private capturing = false;

    public constructor(private readonly buildParams: BuildParams.Interface) {}

    public run<T>(debuggerService: Debugger.Interface, callback: () => T): T {
        /**
         * The switch that removes the debugger from a project also leaves the global console alone.
         */
        if (this.buildParams.get<boolean>("DebuggerDisabled") === true) {
            return callback();
        }

        this.install();
        return this.storage.run(debuggerService, callback);
    }

    /**
     * Every call still reaches the original method first, so the terminal and CloudWatch output
     * do not change.
     */
    private install(): void {
        if (this.installed) {
            return;
        }
        this.installed = true;

        for (const method of CONSOLE_METHODS) {
            const original = console[method];
            console[method] = (...args: unknown[]) => {
                original.apply(console, args);
                this.capture(method, args);
            };
        }
    }

    private capture(method: ConsoleMethod, args: unknown[]): void {
        const debuggerService = this.storage.getStore();
        if (!debuggerService || this.capturing) {
            return;
        }

        this.capturing = true;
        try {
            debuggerService.log(CONSOLE_NAMESPACE, () => {
                return { method, args };
            });
        } catch {
            // `log` never throws, but a console call must not fail because of the debugger.
        } finally {
            this.capturing = false;
        }
    }
}

export const ConsoleCapture = createImplementation({
    abstraction: ConsoleCaptureAbstraction,
    implementation: ConsoleCaptureImpl,
    dependencies: [BuildParams]
});
