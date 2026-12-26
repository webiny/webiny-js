import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { replaceInPath } from "replace-in-path";
import { ProjectConfigModel } from "@webiny/project/models/ProjectConfigModel.js";
import { getStandaloneDatabase } from "~/deploy/getStandaloneDbDriver.js";
import type { StandaloneTenantStorage } from "~/deploy/getStandaloneDbDriver.js";
import { TENANT_STORAGES_ENV, toTenantStoragesEnv } from "~/deploy/tenantStoragesEnv.js";
import { getApiEntrySubstitutions } from "~/deploy/GenerateApiDbConnection.js";
import { getUnusedDbDriver } from "~/deploy/PruneUnusedDbDriver.js";
import { createDatabaseProcesses } from "~/serve/databaseProcesses.js";
// The api's own reader of the variable. By path: this package can't depend on the api's storage.
import { TenantStorageEnvEntry } from "../../api-storage-pg/src/TenantStorageEnvEntry.js";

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
                component: '<Infra.Core.TenantStorage.Postgres id="pg-eu">',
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
                component: '<Infra.Core.TenantStorage.Pglite id="local-pg">',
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
            '<Infra.Core.TenantStorage.Pglite id="default"> can\'t use the id "default"'
        ],
        [
            "an id that isn't a lowercase slug",
            [{ id: "PG_EU", label: "P" }],
            '<Infra.Core.TenantStorage.Pglite id="PG_EU"> has the id "PG_EU", which isn\'t a lowercase slug'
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
            '<Infra.Core.TenantStorage.Postgres id="tenants"> and <Infra.Core.TenantStorage.Pglite id="tenants"> both have the id "tenants"'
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

        expect(database.storages.describe(database.family)).toBe(
            'Storages: default = SQLite (root); old-pg = Postgres "Old" (retired); local-pg = PGlite "Local Postgres"'
        );

        const pgliteDefault = await getStandaloneDatabase(
            configWith({ "Infra/Pglite": [{ params: {} }] }) as any
        );
        expect(pgliteDefault.storages.describe(pgliteDefault.family)).toBe(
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
        const storages: StandaloneTenantStorage[] = [
            {
                id: "pg-eu",
                label: "Postgres EU",
                retired: true,
                family: "Postgres",
                component: "<Infra.Core.TenantStorage.Postgres>",
                connection: { WEBINY_PG_HOST: "pg.internal", WEBINY_PG_PORT: "5433" }
            },
            {
                id: "local-pg",
                label: "Local",
                retired: false,
                family: "PGlite",
                component: '<Infra.Core.TenantStorage.Pglite id="local-pg">',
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
            '<Infra.Core.TenantStorage.Pglite id="local-pg"> has no port yet'
        );
    });

    describe("with tenant storages only", () => {
        const tenantStoragesOnly = {
            "Infra/TenantStorage/Postgres": [
                { params: { id: "eu", label: "Europe", ...pgServer } },
                { params: { id: "main", label: "Main", default: true, ...pgServer } }
            ]
        };

        it("runs without a main storage, on the one marked with `default`", async () => {
            const database = await getStandaloneDatabase(configWith(tenantStoragesOnly) as any);

            expect(database.driver).toBeNull();
            expect(database.pglite).toBeUndefined();
            expect(database.storages.describe(database.family)).toBe(
                'Storages: main = Postgres "Main" (default, root); eu = Postgres "Europe"'
            );
            // No storage is SQLite.
            expect(getUnusedDbDriver(database)).toBe("sqlite");
        });

        it("builds an entry with no main storage and nothing of the SQLite storage", async () => {
            const database = await getStandaloneDatabase(configWith(tenantStoragesOnly) as any);
            const entry = generateEntry(
                getApiEntrySubstitutions({
                    driver: database.driver,
                    tenantStorageIds: database.tenantStorages.map(storage => storage.id),
                    defaultTenantStorageId: database.storages.getDefaultTenantStorage()?.id
                })
            );

            expect(entry).not.toMatch(PLACEHOLDER_IN_CODE);
            expect(entry).not.toMatch(/import .*api-storage-sqlite/);
            expect(entry).not.toContain("createPgConnection.js");
            expect(entry).toContain(
                `createSqlApiHandler({
    extensions,
    storages: createPgTenantStorages({ ids: ["eu","main"], defaultId: "main" })
});`
            );
        });

        it("hands the api the flag, also for a PGlite database `watch` starts", async () => {
            const database = await getStandaloneDatabase(
                configWith({
                    "Infra/TenantStorage/Pglite": [
                        { params: { id: "main", label: "Main", default: true } },
                        { params: { id: "eu", label: "Europe", default: false } }
                    ]
                }) as any
            );

            const processes = createDatabaseProcesses(database);
            expect(processes.specs.map(spec => spec.name)).toEqual(["db:main", "db:eu"]);

            const env = toTenantStoragesEnv(database.tenantStorages, { main: 54320, eu: 54321 });
            const entries = JSON.parse(env).map(TenantStorageEnvEntry.parse);
            expect(
                entries.map((entry: TenantStorageEnvEntry) => [entry.id, entry.isDefault()])
            ).toEqual([
                ["main", true],
                ["eu", false]
            ]);
        });

        it("refuses them when none is marked with `default`, saying what to add", async () => {
            const config = configWith({
                "Infra/TenantStorage/Pglite": [{ params: { id: "eu", label: "Europe" } }]
            });
            await expect(getStandaloneDatabase(config as any)).rejects.toThrow(
                "mark one of its <Infra.Core.TenantStorage.*> storages with `default`"
            );
        });

        it("refuses two marked ones, also across components, and a retired one", async () => {
            const two = configWith({
                ...tenantStoragesOnly,
                "Infra/TenantStorage/Pglite": [
                    { params: { id: "local", label: "Local", default: true } }
                ]
            });
            await expect(getStandaloneDatabase(two as any)).rejects.toThrow(
                'both "main" and "local" are marked with `default`'
            );

            const retired = configWith({
                "Infra/TenantStorage/Pglite": [
                    { params: { id: "local", label: "Local", default: true, retired: true } }
                ]
            });
            await expect(getStandaloneDatabase(retired as any)).rejects.toThrow(
                'Tenant storage "local" is marked with both `default` and `retired`'
            );
        });

        it("refuses a marked one next to a main storage", async () => {
            const config = configWith({
                ...sqlite,
                ...tenantStoragesOnly,
                "Project/MainStorage": [{ params: { component: "<Infra.Core.Sqlite />" } }]
            });
            await expect(getStandaloneDatabase(config as any)).rejects.toThrow(
                'your config declares <Infra.Core.Sqlite /> and marks tenant storage "main" with `default`.'
            );
        });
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
