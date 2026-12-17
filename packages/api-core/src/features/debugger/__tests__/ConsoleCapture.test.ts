import { beforeAll, describe, expect, it, vi } from "vitest";
import { CONSOLE_NAMESPACE, runWithConsoleCapture } from "../ConsoleCapture.js";
import type { Debugger } from "../abstractions.js";

interface ICapturedEntry {
    namespace: string;
    payload: unknown;
}

const createDebugger = (onLog?: () => void) => {
    const entries: ICapturedEntry[] = [];
    const debuggerService = {
        log: (namespace: string, payload: () => unknown) => {
            entries.push({ namespace, payload: payload() });
            onLog?.();
        }
    } as unknown as Debugger.Interface;

    return { debuggerService, entries };
};

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

describe("runWithConsoleCapture", () => {
    const originalLog = vi.fn();
    const originalError = vi.fn();

    /**
     * The capture wraps whatever the console methods are when it first runs, so the originals are
     * replaced before that, once for the whole file.
     */
    beforeAll(() => {
        console.log = originalLog;
        console.error = originalError;
    });

    it("should capture console calls and still call the original method", () => {
        const { debuggerService, entries } = createDebugger();

        runWithConsoleCapture(debuggerService, () => {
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
        const { debuggerService, entries } = createDebugger();

        runWithConsoleCapture(debuggerService, () => {});
        console.log("outside");

        expect(entries).toEqual([]);
        expect(originalLog).toHaveBeenCalledWith("outside");
    });

    it("should keep the calls of concurrent runs apart", async () => {
        const first = createDebugger();
        const second = createDebugger();

        await Promise.all([
            runWithConsoleCapture(first.debuggerService, async () => {
                console.log("first:before");
                await wait(10);
                console.log("first:after");
            }),
            runWithConsoleCapture(second.debuggerService, async () => {
                await wait(5);
                console.log("second");
            })
        ]);

        const argsOf = (entries: ICapturedEntry[]) => {
            return entries.map(entry => (entry.payload as { args: unknown[] }).args[0]);
        };

        expect(argsOf(first.entries)).toEqual(["first:before", "first:after"]);
        expect(argsOf(second.entries)).toEqual(["second"]);
    });

    it("should not capture console calls made by the debugger itself", () => {
        const { debuggerService, entries } = createDebugger(() => {
            console.error("debugger failed");
        });

        runWithConsoleCapture(debuggerService, () => {
            console.log("from resolver");
        });

        expect(entries).toHaveLength(1);
        expect(originalError).toHaveBeenCalledWith("debugger failed");
    });
});
