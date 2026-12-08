import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * The Postgres storage is shared by the standalone server and AWS Lambda, so it may depend on
 * neither: no Node server, no self-hosted auth (standalone only) and nothing AWS. It is generic: the
 * CMS and ACO on Postgres are modules the project adds, so it depends on neither of those either.
 */
describe("api-storage-pg dependencies", () => {
    const packageJson = JSON.parse(
        fs.readFileSync(path.join(import.meta.dirname, "..", "package.json"), "utf8")
    ) as Record<string, Record<string, string> | undefined>;

    const dependencies = [
        ...Object.keys(packageJson.dependencies ?? {}),
        ...Object.keys(packageJson.peerDependencies ?? {})
    ];

    it("has dependencies", () => {
        expect(dependencies).toContain("@webiny/api-core-sql");
    });

    it("depends on no standalone handler, self-hosted auth or AWS package", () => {
        const forbidden = dependencies.filter(name => {
            return (
                name.startsWith("@webiny/api-kernel") ||
                name.startsWith("@webiny/self-hosted-auth") ||
                name.startsWith("@webiny/aws-sdk") ||
                name.startsWith("@aws-sdk/") ||
                /(^|[-/])aws($|-)/.test(name) ||
                name.includes("dynamodb")
            );
        });

        expect(forbidden).toEqual([]);
    });

    it("depends on no CMS or ACO package", () => {
        const all = [...dependencies, ...Object.keys(packageJson.devDependencies ?? {})];
        expect(all.filter(name => /api-headless-cms|api-aco/.test(name))).toEqual([]);
    });

    it("imports no standalone handler, self-hosted auth or AWS package", () => {
        const srcDir = path.join(import.meta.dirname, "..", "src");
        const imports = fs
            .readdirSync(srcDir, { recursive: true, encoding: "utf8" })
            .filter(file => file.endsWith(".ts"))
            .flatMap(file => {
                const source = fs.readFileSync(path.join(srcDir, file), "utf8");
                return [...source.matchAll(/from "([^"]+)"/g)].map(match => match[1]);
            });

        expect(imports.length).toBeGreaterThan(0);
        expect(
            imports.filter(name => /api-kernel|self-hosted-auth|aws|dynamodb/.test(name))
        ).toEqual([]);
        expect(imports.filter(name => /api-headless-cms|api-aco/.test(name))).toEqual([]);
    });
});
