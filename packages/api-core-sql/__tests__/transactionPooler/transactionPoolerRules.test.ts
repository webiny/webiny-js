import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { findTransactionPoolerViolations } from "./transactionPoolerRules.js";

const rules = (source: string) => findTransactionPoolerViolations(source).map(({ rule }) => rule);

describe("the transaction-pooler rules", () => {
    describe("flag", () => {
        it("a session SET, in a raw statement and in a template", () => {
            expect(rules(`knex.raw("SET statement_timeout = '5s'");`)).toEqual(["session-set"]);
            expect(rules("await trx.raw(`set search_path to ${schema}`);")).toEqual([
                "session-set"
            ]);
            expect(rules(`knex.raw("SET SESSION work_mem = '64MB'");`)).toEqual(["session-set"]);
            expect(rules(`knex.raw("SET LOCAL a = 1; SET b = 2");`)).toEqual(["session-set"]);
        });

        it("set_config(…, false)", () => {
            expect(rules(`knex.raw("select set_config('work_mem', '64MB', false)");`)).toEqual([
                "session-set"
            ]);
        });

        it("knex's searchPath option", () => {
            expect(rules(`knex({ client: "pg", searchPath: ["webiny"] });`)).toEqual([
                "search-path-option"
            ]);
        });

        it("a named prepared statement", () => {
            expect(
                rules(`client.query({ name: "fetch-entry", text: "select 1", values: [] });`)
            ).toEqual(["named-prepared-statement"]);
            expect(rules(`knex.raw("PREPARE fetch_entry AS select 1");`)).toEqual([
                "named-prepared-statement"
            ]);
        });

        it("a session advisory lock", () => {
            expect(rules(`trx.raw("select pg_advisory_lock(?)", [key]);`)).toEqual([
                "session-advisory-lock"
            ]);
            expect(rules("trx.raw(`select pg_try_advisory_lock_shared(${key})`);")).toEqual([
                "session-advisory-lock"
            ]);
        });

        it("LISTEN", () => {
            expect(rules(`client.query("LISTEN entry_changed");`)).toEqual(["listen"]);
        });
    });

    describe("allow", () => {
        it("what is scoped to the transaction", () => {
            expect(
                rules(`trx.raw("SET LOCAL enable_seqscan = off; SET LOCAL jit = off;");`)
            ).toEqual([]);
            expect(rules(`trx.raw("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE");`)).toEqual([]);
            expect(rules(`trx.raw("select set_config('work_mem', '64MB', true)");`)).toEqual([]);
            expect(rules(`trx.raw("select pg_advisory_xact_lock(?)", [key]);`)).toEqual([]);
        });

        it("what only looks like it", () => {
            expect(rules(`knex.raw("UPDATE entries SET value = ? WHERE id = ?");`)).toEqual([]);
            expect(rules(`throw new Error("Set WEBINY_PG_HOST to the cluster's host.");`)).toEqual(
                []
            );
            expect(rules(`client.query({ text: "select 1", values: [] });`)).toEqual([]);
            // Comments and regular expressions aren't SQL.
            expect(rules(`// SET statement_timeout = '5s'\nconst x = 1;`)).toEqual([]);
            expect(rules(`/* uses pg_advisory_lock( once */ const y = 2;`)).toEqual([]);
            expect(rules(`const WRITE = /\\b(pg_advisory_lock|LISTEN x)\\b/i;`)).toEqual([]);
        });
    });

    describe("on the Postgres and SQL packages' sources", () => {
        const packagesDir = path.resolve(import.meta.dirname, "../../..");
        const packages = fs
            .readdirSync(packagesDir)
            .filter(name => /-(pg|sql)$/.test(name))
            .sort();

        const sourceFiles = (dir: string): string[] => {
            return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
                const file = path.join(dir, entry.name);
                if (entry.isDirectory()) {
                    return sourceFiles(file);
                }
                return /\.tsx?$/.test(entry.name) && !entry.name.endsWith(".d.ts") ? [file] : [];
            });
        };

        it("covers the packages that talk to the database", () => {
            expect(packages).toEqual(
                expect.arrayContaining([
                    "api-aco-pg",
                    "api-composition-aws-pg",
                    "api-core-sql",
                    "api-headless-cms-pg",
                    "api-storage-pg",
                    "api-websockets-sql"
                ])
            );
        });

        it("finds nothing today", () => {
            const violations = packages.flatMap(name => {
                const src = path.join(packagesDir, name, "src");
                if (!fs.existsSync(src)) {
                    return [];
                }
                return sourceFiles(src).flatMap(file => {
                    const relative = path.relative(packagesDir, file);
                    return findTransactionPoolerViolations(fs.readFileSync(file, "utf8")).map(
                        violation =>
                            `${relative}:${violation.line} ${violation.rule}: ${violation.text}`
                    );
                });
            });

            expect(violations).toEqual([]);
        });
    });
});
