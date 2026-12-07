import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Options } from "yargs";
import type { CtlError } from "~/domain/errors.js";
import type { ParsedArgs } from "./ParsedArgs.js";

export interface CommandDefinition {
    // yargs syntax: `login [api-url]`, `use <name>`.
    command: string;
    describe: string;
    options?: Record<string, Options>;
    examples?: Array<[string, string]>;
    subcommands?: CommandDefinition[];
    // Its result is printed as JSON on stdout; its error as JSON on stderr, with its exit code.
    run(args: ParsedArgs): Promise<Result<unknown, CtlError<any>>>;
}

/** One top-level `webinyctl` command. */
export interface ICtlCommand {
    definition(): CommandDefinition;
}

export const CtlCommand = createAbstraction<ICtlCommand>("Ctl/Command");

export namespace CtlCommand {
    export type Interface = ICtlCommand;
    export type Definition = CommandDefinition;
    export type Args = ParsedArgs;
}

/** Parses the arguments, runs the command, prints what it returns, and gives the exit code. */
export interface ICommandLine {
    run(argv: string[]): Promise<number>;
}

export const CommandLine = createAbstraction<ICommandLine>("Ctl/CommandLine");

export namespace CommandLine {
    export type Interface = ICommandLine;
}
