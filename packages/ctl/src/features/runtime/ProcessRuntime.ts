import os from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import type { CtlRuntime } from "./abstractions.js";

/** The runtime of the real process: its environment, home directory, streams and clock. */
export class ProcessRuntime implements CtlRuntime.Interface {
    readonly env = process.env;
    readonly homeDir = os.homedir();
    readonly fetch = globalThis.fetch.bind(globalThis);

    readonly stdout: CtlRuntime.Stream = {
        write: text => {
            process.stdout.write(text);
        },
        isTTY: process.stdout.isTTY === true
    };

    readonly stderr: CtlRuntime.Stream = {
        write: text => {
            process.stderr.write(text);
        },
        isTTY: process.stderr.isTTY === true
    };

    now(): number {
        return Date.now();
    }

    async sleep(ms: number): Promise<void> {
        await delay(ms);
    }
}
