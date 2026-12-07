import yargs from "yargs";
import type { Argv } from "yargs";
import type { Result } from "@webiny/feature/api";
import { CommandLine as Abstraction } from "./abstractions.js";
import { CtlCommand } from "./abstractions.js";
import { ParsedArgs } from "./ParsedArgs.js";
import { Output } from "~/features/output/abstractions.js";
import { CtlRuntime } from "~/features/runtime/abstractions.js";
import { CtlError } from "~/domain/errors.js";
import { UnexpectedError } from "~/domain/errors.js";
import { UsageError } from "~/domain/errors.js";
import { ExitCode } from "~/domain/ExitCode.js";
import { BINARY_NAME } from "~/domain/constants.js";

type Outcome = Result<unknown, CtlError<any>>;

const DESCRIPTION = [
    "Work with a running Webiny instance from the command line.",
    "Results are JSON on stdout; errors are JSON on stderr ({ error: { code, message, data } }).",
    "Exit codes: 0 ok, 1 error, 2 usage, 3 login required, 4 forbidden, 5 not found, 6 network."
].join("\n");

class YargsCommandLine implements Abstraction.Interface {
    constructor(
        private commands: CtlCommand.Interface[],
        private output: Output.Interface,
        private runtime: CtlRuntime.Interface
    ) {}

    async run(argv: string[]): Promise<number> {
        let outcome: Outcome | null = null;
        const setOutcome = (value: Outcome) => {
            outcome = value;
        };

        const parser = yargs(argv)
            .scriptName(BINARY_NAME)
            .usage(`$0 <command> [options]\n\n${DESCRIPTION}`)
            .option("profile", {
                type: "string",
                global: true,
                describe:
                    "The profile (saved login) to use. Defaults to $WEBINYCTL_PROFILE, then the current profile."
            })
            .strict()
            .demandCommand(1, `Pass a command. Run ${BINARY_NAME} --help to see them.`)
            .version(false)
            .help()
            .wrap(100)
            .exitProcess(false)
            .fail((message, error) => {
                if (error) {
                    throw error;
                }
                throw new UsageError(message);
            });

        for (const command of this.commands) {
            register(parser, command.definition(), setOutcome);
        }

        let printed = "";
        try {
            await parser.parseAsync(argv, {}, (_error, _parsed, text) => {
                printed = text;
            });
        } catch (error) {
            return this.fail(error);
        }

        // `--help` and friends: yargs answered without running a command.
        if (!outcome) {
            if (printed) {
                this.runtime.stdout.write(`${printed}\n`);
            }
            return ExitCode.Ok;
        }

        const result: Outcome = outcome;
        if (result.isFail()) {
            this.output.error(result.error);
            return result.error.exitCode;
        }
        this.output.result(result.value);
        return ExitCode.Ok;
    }

    private fail(error: unknown): number {
        if (error instanceof CtlError) {
            this.output.error(error);
            return error.exitCode;
        }
        // yargs reports its own validation failures as plain errors named `YError`.
        if (error instanceof Error && error.name === "YError") {
            const usage = new UsageError(error.message);
            this.output.error(usage);
            return usage.exitCode;
        }
        const message = error instanceof Error ? error.message : String(error);
        const unexpected = new UnexpectedError(message);
        this.output.error(unexpected);
        return unexpected.exitCode;
    }
}

function register(
    parser: Argv,
    definition: CtlCommand.Definition,
    setOutcome: (outcome: Outcome) => void
): void {
    parser.command({
        command: definition.command,
        describe: definition.describe,
        builder: (builder: Argv) => {
            for (const [name, option] of Object.entries(definition.options ?? {})) {
                builder.option(name, option);
            }
            for (const [example, description] of definition.examples ?? []) {
                builder.example(example, description);
            }
            for (const subcommand of definition.subcommands ?? []) {
                register(builder, subcommand, setOutcome);
            }
            return builder;
        },
        handler: async (args: Record<string, unknown>) => {
            const parsed = new ParsedArgs(args);
            const outcome = await definition.run(parsed);
            setOutcome(outcome);
        }
    });
}

export const CommandLine = Abstraction.createImplementation({
    implementation: YargsCommandLine,
    dependencies: [[CtlCommand, { multiple: true }], Output, CtlRuntime]
});
