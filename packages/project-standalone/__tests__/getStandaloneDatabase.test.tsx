import path from "node:path";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import { Pglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Postgres } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Sqlite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { ProjectConfigModel } from "@webiny/project/models/ProjectConfigModel.js";
import { DeclaredStorages } from "@webiny/project/tenantStorages/index.js";
import { getStandaloneDatabase } from "~/deploy/getStandaloneDbDriver.js";

/** A project config holding the given extension instances, as `GetProjectConfigService` returns it. */
const configWith = (extensions: Record<string, Array<{ params: Record<string, unknown> }>>) => ({
    execute: async () => ProjectConfigModel.create(extensions as any)
});

/** The config's storages as a whole, which every resolved database has. */
const storages = expect.any(DeclaredStorages);

const postgres = { host: "db", port: 5432, user: "u", password: "p", database: "webiny" };

describe("getStandaloneDatabase", () => {
    it("connects to Postgres", async () => {
        const database = await getStandaloneDatabase(
            configWith({ "Infra/Postgres": [{ params: postgres }] }) as any
        );
        expect(database).toEqual({
            driver: "postgres",
            family: "Postgres",
            tenantStorages: [],
            storages
        });
    });

    it("connects to SQLite", async () => {
        const database = await getStandaloneDatabase(
            configWith({ "Infra/Sqlite": [{ params: { filename: "db.sqlite" } }] }) as any
        );
        expect(database).toEqual({
            driver: "sqlite",
            family: "SQLite",
            tenantStorages: [],
            storages
        });
    });

    it("runs PGlite as Postgres", async () => {
        const defaults = await getStandaloneDatabase(
            configWith({ "Infra/Pglite": [{ params: {} }] }) as any
        );
        expect(defaults).toEqual({
            driver: "postgres",
            family: "PGlite",
            tenantStorages: [],
            storages,
            // No port configured: a free one is picked when the database starts.
            pglite: { port: null, dataDir: path.join(process.cwd(), ".webiny/postgres") }
        });

        const custom = await getStandaloneDatabase(
            configWith({
                "Infra/Pglite": [{ params: { port: 6000, dataDir: "/data/pg" } }]
            }) as any
        );
        expect(custom.pglite).toEqual({ port: 6000, dataDir: "/data/pg" });
    });

    it("requires a database", async () => {
        await expect(getStandaloneDatabase(configWith({}) as any)).rejects.toThrow(
            "No database configured"
        );
    });

    describe("with two main storages", () => {
        beforeEach(() => {
            vi.stubEnv("WEBINY_HOSTING_TYPE", "standalone");
        });

        afterEach(() => {
            vi.unstubAllEnvs();
        });

        const STORAGES: Array<[string, React.ReactElement]> = [
            ["<Infra.Core.Sqlite />", <Sqlite key="sqlite" filename="db.sqlite" />],
            ["<Infra.Core.Postgres />", <Postgres key="postgres" {...postgres} />],
            ["<Infra.Core.Pglite />", <Pglite key="pglite" />],
            // As a provider's component renders it: Supabase's, PlanetScale's.
            [
                "<Infra.Core.Acme />",
                <Postgres key="acme" {...postgres} component="<Infra.Core.Acme />" />
            ]
        ];
        const PAIRS = STORAGES.flatMap(first =>
            STORAGES.filter(second => second !== first).map(
                second => [...first, ...second] as const
            )
        );

        const databaseOf = async (...lines: React.ReactElement[]) => {
            const Extensions = () => <>{lines}</>;
            const config = (await renderExtensions({
                Extensions,
                sdkParams: { env: "dev" } as unknown as ProjectSdkParamsService.Params
            })) as Record<string, any>;
            const entries = Object.entries(config).map(([type, value]) => [
                type,
                [value].flat().map(params => ({ params }))
            ]);
            return getStandaloneDatabase(configWith(Object.fromEntries(entries)) as any);
        };

        it.each(PAIRS)("refuses %s before %s", async (first, firstLine, second, secondLine) => {
            await expect(databaseOf(firstLine, secondLine)).rejects.toThrow(
                `your config declares ${first} and ${second}.`
            );
        });

        it.each(STORAGES)("refuses %s twice", async (name, line) => {
            await expect(
                databaseOf(
                    <React.Fragment key="first">{line}</React.Fragment>,
                    <React.Fragment key="second">{line}</React.Fragment>
                )
            ).rejects.toThrow(`your config declares ${name} more than once.`);
        });

        it.each(STORAGES)("accepts %s alone", async (_, line) => {
            await expect(databaseOf(line)).resolves.toBeDefined();
        });
    });
});
