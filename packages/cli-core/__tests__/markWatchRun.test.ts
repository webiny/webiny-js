import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DefaultArgvParserService } from "~/services/ArgvParserService/ArgvParserService.js";
import { markWatchRun } from "~/utils/markWatchRun.js";
import { WATCH_RUN_ENV_VAR } from "@webiny/project/extensions/infra/watchRunEnvVar.js";

// The parser with the one global option that takes a value, as cli-core registers it.
const parser = new DefaultArgvParserService({
    execute: () => [
        {
            execute: () => ({
                name: "log-level",
                config: { type: "string", description: "Log level." }
            })
        }
    ]
} as never);

const markFor = (argv: string[]) => {
    const parsed = parser.parse<{ _: Array<string | number> }>(argv);
    markWatchRun(parsed);
    return process.env[WATCH_RUN_ENV_VAR];
};

describe("markWatchRun", () => {
    afterEach(() => {
        delete process.env[WATCH_RUN_ENV_VAR];
    });

    it("marks a watch run", () => {
        expect(markFor(["watch", "api"])).toBe("true");
    });

    it("reads the command after a global option that takes a value", () => {
        expect(markFor(["--log-level", "debug", "watch"])).toBe("true");
    });

    it("leaves other commands unmarked", () => {
        expect(markFor(["build", "api"])).toBeUndefined();
        expect(markFor(["serve"])).toBeUndefined();
        expect(markFor(["--log-level", "debug", "build"])).toBeUndefined();
    });
});
