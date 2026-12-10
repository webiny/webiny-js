import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DependencyScan } from "./DependencyScan.js";

/*
 * The dependency guard guarding itself. The fixture holds a known set of tokens and, deliberately,
 * bait: identifiers after the last dependency array that an over-greedy match would report.
 */

const fixture = () => {
    return readFileSync(join(import.meta.dirname, "__fixtures__/dependencyFixture.txt"), "utf8");
};

describe("DependencyScan.requiredTokens", () => {
    it("finds exactly the non-optional tokens, in order", () => {
        expect(DependencyScan.requiredTokens(fixture())).toEqual([
            "AlphaToken",
            "BetaToken",
            "DeltaToken",
            "AlphaToken"
        ]);
    });

    it("leaves out a dependency declared optional", () => {
        expect(DependencyScan.requiredTokens(fixture())).not.toContain("GammaOptional");
    });

    it("does not run past a dependency array into the rest of the file", () => {
        const tokens = DependencyScan.requiredTokens(fixture());

        for (const bait of [
            "BaitTargetType",
            "BaitErrorResponse",
            "BaitListResponse",
            "BaitMapper"
        ]) {
            expect(tokens).not.toContain(bait);
        }
    });

    it("ignores an empty dependency array", () => {
        expect(DependencyScan.requiredTokens("dependencies: []")).toEqual([]);
    });

    it("finds nothing in a file with no dependency arrays", () => {
        expect(DependencyScan.requiredTokens("const x = [Alpha, Beta];")).toEqual([]);
    });

    it("handles several arrays in one file", () => {
        const source = "dependencies: [One]\nfoo\ndependencies: [Two, Three]";

        expect(DependencyScan.requiredTokens(source)).toEqual(["One", "Two", "Three"]);
    });

    it("keeps a token that mentions optional without declaring it", () => {
        const source = "dependencies: [[Alpha, { optional: false }]]";

        expect(DependencyScan.requiredTokens(source)).toContain("Alpha");
    });

    it("ignores a line comment inside a dependency array", () => {
        const source = `
            dependencies: [
                ActivityRecordsRepository,
                // Both optional for the same reason as \`CapabilityAvailability\`: the extension
                // may not be installed.
                [ResolveAiCapabilityUseCase, { optional: true }],
                [Ai, { optional: true }]
            ]
        `;

        expect(DependencyScan.requiredTokens(source)).toEqual(["ActivityRecordsRepository"]);
    });

    it("ignores a block comment inside a dependency array", () => {
        const source = `
            dependencies: [
                IdentityContext,
                /* TaskService is resolved lazily instead. */
                [TaskService, { optional: true }]
            ]
        `;

        expect(DependencyScan.requiredTokens(source)).toEqual(["IdentityContext"]);
    });
});
