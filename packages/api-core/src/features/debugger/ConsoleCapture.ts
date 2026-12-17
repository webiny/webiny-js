import { AsyncLocalStorage } from "node:async_hooks";
import type { Debugger } from "./abstractions.js";

export const CONSOLE_NAMESPACE = "core.console";

const CONSOLE_METHODS = ["debug", "error", "info", "log", "warn"] as const;

type ConsoleMethod = (typeof CONSOLE_METHODS)[number];

/**
 * `console` is one global object, but a debug session belongs to one request. On a long-running
 * server, requests run concurrently, so the session a call belongs to is looked up in the async
 * context it was made from, never in shared state.
 */
const storage = new AsyncLocalStorage<Debugger.Interface>();

let installed = false;

/**
 * Set while a call is being captured. If the debugger itself writes to the console, for example
 * when a payload fails to serialize, that call must not be captured again.
 */
let capturing = false;

const capture = (method: ConsoleMethod, args: unknown[]): void => {
    const debuggerService = storage.getStore();
    if (!debuggerService || capturing) {
        return;
    }

    capturing = true;
    try {
        debuggerService.log(CONSOLE_NAMESPACE, () => {
            return { method, args };
        });
    } catch {
        // `log` never throws, but a console call must not fail because of the debugger.
    } finally {
        capturing = false;
    }
};

/**
 * Wraps the console methods once per process. Every call still reaches the original method first,
 * so the terminal and CloudWatch output do not change.
 */
const install = (): void => {
    if (installed) {
        return;
    }
    installed = true;

    for (const method of CONSOLE_METHODS) {
        const original = console[method];
        console[method] = (...args: unknown[]) => {
            original.apply(console, args);
            capture(method, args);
        };
    }
};

/**
 * Runs `callback` with console calls captured into the given debugger's session. The debugger
 * decides what is kept: nothing is captured without an open session and a matching namespace.
 */
export const runWithConsoleCapture = <T>(
    debuggerService: Debugger.Interface,
    callback: () => T
): T => {
    install();
    return storage.run(debuggerService, callback);
};
