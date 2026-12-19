import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * Connection errors are each connection type's business: the packages that hold the connections
 * name no pooler or provider, and depend on none of the providers' packages. Each provider's own
 * package (its `SqlConnectionType` and handler abstraction) knows its pooler's errors. And the
 * contract in this package names no database at all: it is the same for every SQL database.
 */
const packagesDir = path.resolve(import.meta.dirname, "../..");

const POOLERS_AND_PROVIDERS =
    /pgbouncer|supavisor|planetscale|supabase|emaxconn|max_client_conn|server conn crashed|server login has been failing/i;
const DATABASES_AND_DRIVERS = /postgres|\bpg\b|pg_|sqlite|mysql|pgbouncer|supavisor/i;

const sourceFiles = (dir: string): string[] => {
    return fs
        .readdirSync(dir, { recursive: true, encoding: "utf8" })
        .filter(file => /\.tsx?$/.test(file))
        .map(file => path.join(dir, file));
};

const lines = (files: string[], pattern: RegExp): string[] => {
    return files.flatMap(file => {
        return fs
            .readFileSync(file, "utf8")
            .split("\n")
            .map((line, index) => ({ line, index }))
            .filter(({ line }) => pattern.test(line))
            .map(
                ({ line, index }) =>
                    `${path.relative(packagesDir, file)}:${index + 1}: ${line.trim()}`
            );
    });
};

describe("connection errors are provider-neutral", () => {
    it("the contract in api-core-sql names no database, driver, pooler or provider", () => {
        const files = sourceFiles(
            path.join(packagesDir, "api-core-sql", "src", "connectionErrors")
        );

        expect(files.length).toBeGreaterThan(0);
        expect(lines(files, DATABASES_AND_DRIVERS)).toEqual([]);
        expect(lines(files, POOLERS_AND_PROVIDERS)).toEqual([]);
    });

    for (const name of ["api-core-sql", "api-storage-pg", "api-composition-aws-pg"]) {
        it(`${name} names no pooler or provider, and depends on no provider package`, () => {
            const files = sourceFiles(path.join(packagesDir, name, "src"));
            expect(lines(files, POOLERS_AND_PROVIDERS)).toEqual([]);

            const packageJson = JSON.parse(
                fs.readFileSync(path.join(packagesDir, name, "package.json"), "utf8")
            ) as Record<string, Record<string, string> | undefined>;
            const dependencies = [
                ...Object.keys(packageJson.dependencies ?? {}),
                ...Object.keys(packageJson.peerDependencies ?? {}),
                ...Object.keys(packageJson.devDependencies ?? {})
            ];
            expect(dependencies.filter(dep => /planetscale|supabase/i.test(dep))).toEqual([]);
        });
    }
});
