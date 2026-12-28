import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { ServiceDiscovery } from "@webiny/api-core/features/serviceDiscovery/index.js";
import { createAwsPgTenantStoragesApiHandler, SQL_SCHEMA_SETUP_EVENT_IDENTIFIER } from "~/index.js";
import {
    createGraphql,
    grantFullAccess,
    INSTALL,
    pgRowsMentioning,
    pgTenantStoragesOptions,
    postgresModules,
    startPglite,
    storageProbe,
    type StartedPglite
} from "./pgTenantStorage.js";

/**
 * A deploy with tenant storages only: `eu`, and `main`, which is marked with `default`. No main
 * storage, and none of the function's `WEBINY_PG_*` connection settings. Two PGlite databases stand
 * in for the clusters.
 */

const MAIN = "main";
const EU = "eu";

const extensions = () => [...postgresModules, grantFullAccess, storageProbe] as never;

describe("api-composition-aws-pg — tenant storages only", () => {
    let main: StartedPglite;
    let eu: StartedPglite;
    let handler: ReturnType<typeof createAwsPgTenantStoragesApiHandler>;
    let graphql: ReturnType<typeof createGraphql>;

    beforeAll(async () => {
        // A main storage's settings: nothing may connect with them.
        vi.stubEnv("WEBINY_PG_HOST", "main-storage.invalid");
        vi.stubEnv("WEBINY_PG_SCHEMA", "schema_of_a_main_storage");
        main = await startPglite();
        eu = await startPglite();
        handler = createAwsPgTenantStoragesApiHandler({
            extensions,
            ...pgTenantStoragesOptions({ [EU]: eu, [MAIN]: main }, MAIN)
        });
        graphql = createGraphql(handler);
    });

    afterAll(async () => {
        vi.unstubAllEnvs();
        ServiceDiscovery.clear();
        await main.stop();
        await eu.stop();
    });

    it("sets up the default storage first, and stores the manifests on it", async () => {
        const result = await handler({
            [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: {
                serviceManifests: [{ name: "api", manifest: { url: "https://api.example.com" } }]
            }
        });

        expect(result.done).toEqual([
            "core",
            "auditLogs",
            "websockets",
            "cms",
            "aco",
            expect.stringMatching(/^idle_session_timeout /),
            "service manifests: api",
            `${EU}: core`,
            `${EU}: auditLogs`,
            `${EU}: websockets`,
            `${EU}: cms`,
            `${EU}: aco`,
            expect.stringMatching(new RegExp(`^${EU}: idle_session_timeout `))
        ]);
        const manifests = "webiny_service_manifests";
        expect(await pgRowsMentioning(main.createKnex(), manifests, "api")).toHaveLength(1);
        expect(await pgRowsMentioning(eu.createKnex(), manifests, "")).toEqual([]);
        // The API reads them there too.
        expect(await ServiceDiscovery.load()).toMatchObject({
            api: { url: "https://api.example.com" }
        });
    });

    it("installs, and serves root, a tenant created with no storage and one on another storage", async () => {
        const install = await graphql("root", INSTALL, { installationInput: [] });
        expect(install.system.installSystem).toEqual({ data: true, error: null });
        await graphql(
            "root",
            `
                mutation {
                    createStorageTenant(id: "tenant-a")
                }
            `
        );
        await graphql("root", `mutation { createStorageTenant(id: "tenant-b", storage: "${EU}") }`);

        const scopes = { root: MAIN, "tenant-a": MAIN, "tenant-b": EU };
        for (const [tenant, storage] of Object.entries(scopes)) {
            const { probeScope } = await graphql(tenant, "{ probeScope }");
            expect(probeScope).toEqual({ tenant, storage });
            const write = `mutation { writeTenantData(titles: ["Entry of ${tenant}"]) }`;
            expect((await graphql(tenant, write)).writeTenantData).toEqual([`Entry of ${tenant}`]);
        }

        const mainKnex = main.createKnex();
        const euKnex = eu.createKnex();
        const rows = (knex: typeof mainKnex, table: string, text: string) => {
            return pgRowsMentioning(knex, table, text);
        };
        // Every tenant's record is on the default storage, and names the storage the tenant is on.
        const records = await mainKnex("webiny_core_tenants").select("id", "data");
        const recorded = records.map(row => [row.id, JSON.parse(row.data).settings.storage]);
        expect(Object.fromEntries(recorded)).toEqual(scopes);
        expect(await rows(euKnex, "webiny_core_tenants", "")).toEqual([]);

        // Each tenant's entries in its own database only.
        const entries = "webiny_cms_entries";
        expect(await rows(mainKnex, entries, "Entry of root")).toHaveLength(1);
        expect(await rows(mainKnex, entries, "Entry of tenant-a")).toHaveLength(1);
        expect(await rows(mainKnex, entries, "Entry of tenant-b")).toEqual([]);
        expect(await rows(euKnex, entries, "Entry of tenant-b")).toHaveLength(1);

        // Tenant B's global key-value data went to the default storage, its own stayed.
        const keyValue = "webiny_core_key_value";
        expect(await rows(mainKnex, keyValue, "probe-global-tenant-b")).toHaveLength(1);
        expect(await rows(euKnex, keyValue, "probe-global-tenant-b")).toEqual([]);
        expect(await rows(euKnex, keyValue, "probe-tenant-b")).toHaveLength(1);
    });

    it("stops when no storage is the default one", async () => {
        const noDefault = createAwsPgTenantStoragesApiHandler({
            extensions,
            ...pgTenantStoragesOptions({ [EU]: eu })
        });

        await expect(createGraphql(noDefault)("root", "{ probeScope }")).rejects.toThrow(
            "The API has no main storage, and none of its tenant storages is marked with `default`"
        );
    });
});
