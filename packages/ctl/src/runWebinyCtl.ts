import type { Container } from "@webiny/di";
import { createCtlContainer } from "./createCtlContainer.js";
import { CommandLine } from "~/features/commands/abstractions.js";
import { ProcessRuntime } from "~/features/runtime/ProcessRuntime.js";
import type { CtlRuntime } from "~/features/runtime/abstractions.js";

export interface RunWebinyCtlParams {
    // The arguments after the binary's name.
    argv: string[];
    // The real process when not given.
    runtime?: CtlRuntime.Interface;
    // Replaces parts of the CLI, e.g. the browser or the keychain in tests.
    register?: (container: Container) => void;
}

/** Runs one `webinyctl` command and returns its exit code. */
export async function runWebinyCtl(params: RunWebinyCtlParams): Promise<number> {
    const runtime = params.runtime ?? new ProcessRuntime();
    const container = createCtlContainer(runtime, params.register);
    const commandLine = container.resolve(CommandLine);
    return commandLine.run(params.argv);
}
