import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import { beforeEach } from "vitest";

vi.mock("execa", () => ({
    execa: vi.fn()
}));

import { execa } from "execa";
import { trustPackages } from "../src/trustPackages.js";
import { TRUSTED_WORKFLOWS } from "../src/trustPackages.js";

const mockedExeca = vi.mocked(execa);

const logger = {
    info: vi.fn(),
    success: vi.fn(),
    warning: vi.fn(),
    error: vi.fn()
};

function npmError(stderr: string) {
    const error = Error("Command failed with exit code 1: npm trust github");
    return Object.assign(error, { stderr });
}

type Respond = (name: string, workflow: string) => Error | undefined;

// Answers `npm trust github <name> ... --file <workflow>` with whatever `respond` returns.
function mockNpm(respond: Respond) {
    const fakeNpm: any = async (_cmd: string, args: string[]) => {
        const workflow = args[args.indexOf("--file") + 1];
        const error = respond(args[2], workflow);
        if (error) {
            throw error;
        }
        return { stdout: "" };
    };
    mockedExeca.mockImplementation(fakeNpm);
}

function calledFor(): string[] {
    const calls: any[][] = mockedExeca.mock.calls;
    return calls.map(([, args]) => args[2]);
}

beforeEach(() => {
    vi.clearAllMocks();
});

describe("trustPackages", () => {
    it("adds every workflow to every package, with direct publishing allowed", async () => {
        mockNpm(() => undefined);

        const results = await trustPackages({
            packages: ["@webiny/a", "@webiny/b"],
            delayMs: 0,
            logger
        });

        expect(results).toHaveLength(2 * TRUSTED_WORKFLOWS.length);
        expect(results.every(r => r.status === "created")).toBe(true);
        expect(mockedExeca.mock.calls[0][1]).toEqual([
            "trust",
            "github",
            "@webiny/a",
            "--repo",
            "webiny/webiny-js",
            "--file",
            "pullRequestsCommandAlpha.yml",
            "--allow-publish",
            "--yes"
        ]);
    });

    it("skips an entry that already exists", async () => {
        const conflict = npmError("npm error code E409\nnpm error 409 Conflict - already exists");
        mockNpm((_name, workflow) => {
            if (workflow === "pullRequestsCommandBeta.yml") {
                return conflict;
            }
            return undefined;
        });

        const results = await trustPackages({ packages: ["@webiny/a"], delayMs: 0, logger });

        expect(results.map(r => r.status)).toEqual(["created", "exists", "created"]);
    });

    it("stops calling npm for a package that is not on the registry", async () => {
        const notFound = npmError("npm error code E404\nnpm error 404 Not Found");
        mockNpm(name => {
            if (name === "@webiny/new") {
                return notFound;
            }
            return undefined;
        });

        const results = await trustPackages({
            packages: ["@webiny/new", "@webiny/a"],
            delayMs: 0,
            logger
        });

        expect(calledFor().filter(name => name === "@webiny/new")).toHaveLength(1);
        expect(results.filter(r => r.name === "@webiny/new").map(r => r.status)).toEqual([
            "missing",
            "missing",
            "missing"
        ]);
        expect(results.filter(r => r.name === "@webiny/a").every(r => r.status === "created")).toBe(
            true
        );
    });

    it("reports any other error as a failure and carries on", async () => {
        const unauthorized = npmError("npm error code E401");
        mockNpm(name => {
            if (name === "@webiny/a") {
                return unauthorized;
            }
            return undefined;
        });

        const results = await trustPackages({
            packages: ["@webiny/a", "@webiny/b"],
            workflows: ["v6_unstableRelease.yml"],
            delayMs: 0,
            logger
        });

        expect(results.map(r => [r.name, r.status])).toEqual([
            ["@webiny/a", "failed"],
            ["@webiny/b", "created"]
        ]);
    });

    it("passes --dry-run through to npm", async () => {
        mockNpm(() => undefined);

        await trustPackages({
            packages: ["@webiny/a"],
            workflows: ["v6_unstableRelease.yml"],
            dryRun: true,
            delayMs: 0,
            logger
        });

        expect(mockedExeca.mock.calls[0][1]).toContain("--dry-run");
    });
});
