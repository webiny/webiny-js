import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DefaultArgvParserService } from "~/services/ArgvParserService/ArgvParserService.js";
import { isWatchRun } from "~/utils/isWatchRun.js";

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

const isWatchRunFor = (argv: string[]) => {
    return isWatchRun(parser.parse<{ _: Array<string | number> }>(argv));
};

describe("isWatchRun", () => {
    it("recognizes a watch run", () => {
        expect(isWatchRunFor(["watch", "api"])).toBe(true);
    });

    it("reads the command after a global option that takes a value", () => {
        expect(isWatchRunFor(["--log-level", "debug", "watch"])).toBe(true);
    });

    it("returns false for other commands", () => {
        expect(isWatchRunFor(["build", "api"])).toBe(false);
        expect(isWatchRunFor(["serve"])).toBe(false);
        expect(isWatchRunFor(["--log-level", "debug", "build"])).toBe(false);
    });
});
