import { createAbstraction } from "@webiny/feature/api";

export interface OutputStream {
    write(text: string): void;
    // Whether a person is watching: JSON is for agents, plain sentences are for terminals.
    isTTY: boolean;
}

/**
 * Everything the CLI takes from the process it runs in. The binary passes the real process;
 * tests pass their own, so nothing reads `process` directly.
 */
export interface ICtlRuntime {
    env: Record<string, string | undefined>;
    homeDir: string;
    stdout: OutputStream;
    stderr: OutputStream;
    fetch: typeof fetch;
    now(): number;
    sleep(ms: number): Promise<void>;
}

export const CtlRuntime = createAbstraction<ICtlRuntime>("Ctl/Runtime");

export namespace CtlRuntime {
    export type Interface = ICtlRuntime;
    export type Stream = OutputStream;
}
