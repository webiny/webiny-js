import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { replaceInPath } from "replace-in-path";
import { ProjectConfigModel } from "@webiny/project/models/ProjectConfigModel.js";
import { getStandaloneDatabase } from "~/deploy/getStandaloneDbDriver.js";
import { formatStandaloneStoragesLine } from "~/deploy/tenantStoragesEnv.js";
import { TENANT_STORAGES_ENV } from "~/deploy/tenantStoragesEnv.js";
import { toTenantStoragesEnv } from "~/deploy/tenantStoragesEnv.js";
import { getApiEntrySubstitutions } from "~/deploy/GenerateApiDbConnection.js";
import { getUnusedDbDriver } from "~/deploy/PruneUnusedDbDriver.js";
import { createDatabaseProcesses } from "~/serve/databaseProcesses.js";

/** A project config holding the given extension instances, as `GetProjectConfigService` returns it. */
const configWith = (extensions: Record<string, Array<{ params: Record<string, unknown> }>>) => ({
    execute: async () => ProjectConfigModel.create(extensions as any)
});

const sqlite = { "Infra/Sqlite": [{ params: { filename: "db.sqlite" } }] };

const pgServer = { host: "pg.internal", port: 5433, user: "u", password: "p", database: "tenants" };

const ENTRY_TEMPLATE = path.join(
    import.meta.dirname,
    "../../project-standalone-template/template/appTemplates/api/graphql/src/index.ts"
);

/** A placeholder left in an import or a call (the template's comment names them too). */
const PLACEHOLDER_IN_CODE = /import \{ __WEBINY_|__WEBINY_\w+__\(/;

/** The api entry the build generates from the template, for the given substitutions. */
const generateEntry = (substitutions: ReturnType<typeof getApiEntrySubstitutions>): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "webiny-entry-"));
    const entry = path.join(dir, "index.ts");
    fs.copyFileSync(ENTRY_TEMPLATE, entry);
    replaceInPath(entry, substitutions);
    const content = fs.readFileSync(entry, "utf8");
    fs.rmSync(dir, { recursive: true, force: true });
    return content;
};

describe("standalone tenant storages", () => {
    afterEach(() => {
        delete process.env[TENANT_STORAGES_ENV];
    });

    it("reads extra storages declared by their endpoints and as local PGlite databases", async () => {
        const database = await getStandaloneDatabase(
            configWith({
                ...sqlite,
                "Infra/TenantStorage/Postgres": [
                    { params: { id: "pg-eu", label: "Postgres EU", ...pgServer, ssl: true } }
                ],
                "Infra/TenantStorage/Pglite": [{ params: { id: "local-pg", label: "Local" } }]
            }) as any
        );

        expect(database.driver).toBe("sqlite");
        expect(database.tenantStorages).toEqual([
            {
                id: "pg-eu",
                label: "Postgres EU",
                retired: false,
                family: "Postgres",
                component: '<Infra.TenantStorage.Postgres id="pg-eu">',
                connection: {
                    WEBINY_PG_HOST: "pg.internal",
                    WEBINY_PG_PORT: "5433",
                    WEBINY_PG_USER: "u",
                    WEBINY_PG_PASSWORD: "p",
                    WEBINY_PG_DATABASE: "tenants",
                    WEBINY_PG_SSL: "true"
                }
            },
            {
                id: "local-pg",
                label: "Local",
                retired: false,
                family: "PGlite",
                component: '<Infra.TenantStorage.Pglite id="local-pg">',
                // The port is picked when the database starts.
                connection: {
                    WEBINY_PG_HOST: "127.0.0.1",
                    WEBINY_PG_USER: "postgres",
                    WEBINY_PG_PASSWORD: "postgres",
                    WEBINY_PG_DATABASE: "postgres",
                    WEBINY_PG_POOL_MAX: "1"
                },
                // Each PGlite storage gets a data folder of its own by default.
                pglite: { port: null, dataDir: path.join(process.cwd(), ".webiny/pglite-local-pg") }
            }
        ]);
    });

    it.each([
        [
            "the default storage's id",
            [{ id: "default", label: "D" }],
            '<Infra.TenantStorage.Pglite id="default"> can\'t use the id "default"'
        ],
        [
            "an id that isn't a lowercase slug",
            [{ id: "PG_EU", label: "P" }],
            '<Infra.TenantStorage.Pglite id="PG_EU"> has the id "PG_EU", which isn\'t a lowercase slug'
        ],
        ["an id with a trailing dash", [{ id: "pg-", label: "P" }], "which isn't a lowercase slug"]
    ])("refuses %s", async (_, storages, message) => {
        const config = configWith({
            ...sqlite,
            "Infra/TenantStorage/Pglite": storages.map(params => ({ params }))
        });
        await expect(getStandaloneDatabase(config as any)).rejects.toThrow(message);
    });

    it("refuses two storages with one id, also across components", async () => {
        const config = configWith({
            ...sqlite,
            "Infra/TenantStorage/Postgres": [
                { params: { id: "tenants", label: "A", ...pgServer } }
            ],
            "Infra/TenantStorage/Pglite": [{ params: { id: "tenants", label: "B" } }]
        });
        await expect(getStandaloneDatabase(config as any)).rejects.toThrow(
            '<Infra.TenantStorage.Postgres id="tenants"> and <Infra.TenantStorage.Pglite id="tenants"> both have the id "tenants"'
        );
    });

    it("prints the storages line from the config: the default storage with root, and each extra one", async () => {
        const database = await getStandaloneDatabase(
            configWith({
                ...sqlite,
                "Infra/TenantStorage/Postgres": [
                    { params: { id: "old-pg", label: "Old", retired: true, ...pgServer } }
                ],
                "Infra/TenantStorage/Pglite": [
                    { params: { id: "local-pg", label: "Local Postgres" } }
                ]
            }) as any
        );

        expect(formatStandaloneStoragesLine(database)).toBe(
            'Storages: default = SQLite (root); old-pg = Postgres "Old" (retired); local-pg = PGlite "Local Postgres"'
        );

        const pgliteDefault = await getStandaloneDatabase(
            configWith({ "Infra/Pglite": [{ params: {} }] }) as any
        );
        expect(formatStandaloneStoragesLine(pgliteDefault)).toBe(
            "Storages: default = PGlite (root)"
        );
    });

    it("builds an entry that connects to the declared storages, and keeps the pg driver", async () => {
        const database = await getStandaloneDatabase(
            configWith({
                ...sqlite,
                "Infra/TenantStorage/Postgres": [
                    { params: { id: "pg-eu", label: "Postgres EU", ...pgServer } }
                ]
            }) as any
        );

        const entry = generateEntry(
            getApiEntrySubstitutions({
                driver: database.driver,
                tenantStorageIds: database.tenantStorages.map(storage => storage.id)
            })
        );

        expect(entry).not.toMatch(PLACEHOLDER_IN_CODE);
        expect(entry).toContain(
            'import { createPgTenantStorages } from "@webiny/api-storage-pg/createPgTenantStorages.js";'
        );
        expect(entry).toContain('storages: createPgTenantStorages({ ids: ["pg-eu"] })');
        // The default storage stays SQLite.
        expect(entry).toContain("storage: createSqliteStorage({ knex: createSqliteConnection() })");

        // A SQLite build with a Postgres storage needs both drivers.
        expect(getUnusedDbDriver(database)).toBeNull();
    });

    it("builds an entry with no extra storages and nothing of the Postgres storage on SQLite", async () => {
        const database = await getStandaloneDatabase(configWith(sqlite) as any);
        const entry = generateEntry(
            getApiEntrySubstitutions({ driver: database.driver, tenantStorageIds: [] })
        );

        expect(entry).not.toMatch(PLACEHOLDER_IN_CODE);
        expect(entry).not.toContain("api-storage-pg/");
        expect(entry).toContain('"./extensions";\n\nexport const handler');
        expect(entry).toContain("storages: []");
        expect(getUnusedDbDriver(database)).toBe("postgres");
        expect(getUnusedDbDriver({ ...database, driver: "postgres" })).toBe("sqlite");
    });

    it("hands the api each storage's connection, with the port its PGlite started on", () => {
        const storages = [
            {
                id: "pg-eu",
                label: "Postgres EU",
                retired: true,
                family: "Postgres",
                component: "<Infra.TenantStorage.Postgres>",
                connection: { WEBINY_PG_HOST: "pg.internal", WEBINY_PG_PORT: "5433" }
            },
            {
                id: "local-pg",
                label: "Local",
                retired: false,
                family: "PGlite",
                component: '<Infra.TenantStorage.Pglite id="local-pg">',
                connection: { WEBINY_PG_HOST: "127.0.0.1" },
                pglite: { port: null, dataDir: "/data" }
            }
        ];

        expect(JSON.parse(toTenantStoragesEnv(storages, { "local-pg": 54400 }))).toEqual([
            {
                id: "pg-eu",
                label: "Postgres EU",
                retired: true,
                type: "postgres",
                connection: { WEBINY_PG_HOST: "pg.internal", WEBINY_PG_PORT: "5433" }
            },
            {
                id: "local-pg",
                label: "Local",
                retired: false,
                type: "postgres",
                connection: { WEBINY_PG_HOST: "127.0.0.1", WEBINY_PG_PORT: "54400" }
            }
        ]);

        expect(() => toTenantStoragesEnv(storages)).toThrow(
            '<Infra.TenantStorage.Pglite id="local-pg"> has no port yet'
        );
    });

    it("starts one database per PGlite storage, and none for a Postgres server", async () => {
        const database = await getStandaloneDatabase(
            configWith({
                "Infra/Pglite": [{ params: {} }],
                "Infra/TenantStorage/Postgres": [
                    { params: { id: "pg-eu", label: "Postgres EU", ...pgServer } }
                ],
                "Infra/TenantStorage/Pglite": [
                    { params: { id: "local-a", label: "A" } },
                    { params: { id: "local-b", label: "B" } }
                ]
            }) as any
        );

        const processes = createDatabaseProcesses(database);
        expect(processes.specs.map(spec => spec.name)).toEqual(["db", "db:local-a", "db:local-b"]);
    });

    it("sets the api's storages once the databases are ready, when there is nothing to start", async () => {
        const database = await getStandaloneDatabase(
            configWith({
                ...sqlite,
                "Infra/TenantStorage/Postgres": [
                    { params: { id: "pg-eu", label: "Postgres EU", ...pgServer } }
                ]
            }) as any
        );

        const processes = createDatabaseProcesses(database);
        expect(processes.specs).toEqual([]);
        await processes.ready;
        expect(JSON.parse(process.env[TENANT_STORAGES_ENV]!)).toMatchObject([
            { id: "pg-eu", type: "postgres", connection: { WEBINY_PG_HOST: "pg.internal" } }
        ]);
    });
});
