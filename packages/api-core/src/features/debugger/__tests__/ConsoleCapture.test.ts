import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { CONSOLE_NAMESPACE } from "../ConsoleCapture.js";
import { ConsoleCaptureImpl } from "../ConsoleCapture.js";
import type { Debugger } from "../abstractions.js";
import type { BuildParams } from "~/features/buildParams/index.js";

interface ICapturedPayload {
    method: string;
    args: unknown[];
}

interface ICapturedEntry {
    namespace: string;
    payload: ICapturedPayload;
}

const createDebugger = (onLog?: () => void) => {
    const entries: ICapturedEntry[] = [];
    const debuggerService = {
        log: (namespace: string, payload: () => ICapturedPayload) => {
            entries.push({ namespace, payload: payload() });
            onLog?.();
        }
    } as unknown as Debugger.Interface;

    return { debuggerService, entries };
};

const createConsoleCapture = (params: Record<string, unknown> = {}) => {
    const buildParams: BuildParams.Interface = {
        get: <T>(key: string) => (params[key] ?? null) as T | null
    };
    return new ConsoleCaptureImpl(buildParams);
};

const firstArgs = (entries: ICapturedEntry[]) => {
    return entries.map(entry => entry.payload.args[0]);
};

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

describe("ConsoleCapture", () => {
    const realLog = console.log;
    const realError = console.error;
    let originalLog = vi.fn();
    let originalError = vi.fn();

    /**
     * Each instance wraps whatever the console methods are when it first runs, so every test gets
     * fresh stubs underneath it and the real methods back afterwards.
     */
    beforeEach(() => {
        originalLog = vi.fn();
        originalError = vi.fn();
        console.log = originalLog;
        console.error = originalError;
    });

    afterEach(() => {
        console.log = realLog;
        console.error = realError;
    });

    it("should capture console calls and still call the original method", () => {
        const consoleCapture = createConsoleCapture();
        const { debuggerService, entries } = createDebugger();

        consoleCapture.run(debuggerService, () => {
            console.log("hello", { id: 1 });
        });

        expect(entries).toEqual([
            {
                namespace: CONSOLE_NAMESPACE,
                payload: { method: "log", args: ["hello", { id: 1 }] }
            }
        ]);
        expect(originalLog).toHaveBeenCalledWith("hello", { id: 1 });
    });

    it("should not capture calls made outside of a run", () => {
        const consoleCapture = createConsoleCapture();
        const { debuggerService, entries } = createDebugger();

        consoleCapture.run(debuggerService, () => {});
        console.log("outside");

        expect(entries).toEqual([]);
        expect(originalLog).toHaveBeenCalledWith("outside");
    });

    it("should keep the calls of concurrent runs apart", async () => {
        const consoleCapture = createConsoleCapture();
        const first = createDebugger();
        const second = createDebugger();

        await Promise.all([
            consoleCapture.run(first.debuggerService, async () => {
                console.log("first:before");
                await wait(10);
                console.log("first:after");
            }),
            consoleCapture.run(second.debuggerService, async () => {
                await wait(5);
                console.log("second");
            })
        ]);

        expect(firstArgs(first.entries)).toEqual(["first:before", "first:after"]);
        expect(firstArgs(second.entries)).toEqual(["second"]);
    });

    it("should not capture console calls made by the debugger itself", () => {
        const consoleCapture = createConsoleCapture();
        const { debuggerService, entries } = createDebugger(() => {
            console.error("debugger failed");
        });

        consoleCapture.run(debuggerService, () => {
            console.log("from resolver");
        });

        expect(entries).toHaveLength(1);
        expect(originalError).toHaveBeenCalledWith("debugger failed");
    });

    it("should leave the console alone when the debugger is disabled", () => {
        const consoleCapture = createConsoleCapture({ DebuggerDisabled: true });
        const { debuggerService, entries } = createDebugger();

        const result = consoleCapture.run(debuggerService, () => {
            console.log("disabled");
            return "done";
        });

        expect(result).toBe("done");
        expect(entries).toEqual([]);
        expect(console.log).toBe(originalLog);
    });
});
