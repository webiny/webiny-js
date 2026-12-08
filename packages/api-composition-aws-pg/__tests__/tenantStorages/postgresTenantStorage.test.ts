import { afterAll } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Knex } from "knex";
import { ServiceDiscovery } from "@webiny/api-core/features/serviceDiscovery/index.js";
import { createAwsPgApiHandler } from "~/index.js";
import { SQL_SCHEMA_SETUP_EVENT_IDENTIFIER } from "~/index.js";
import { createGraphql } from "./pgTenantStorage.js";
import { grantFullAccess } from "./pgTenantStorage.js";
import { INSTALL } from "./pgTenantStorage.js";
import { pgRowsMentioning } from "./pgTenantStorage.js";
import { pgTenantStorages } from "./pgTenantStorage.js";
import { postgresModules } from "./pgTenantStorage.js";
import { startPglite } from "./pgTenantStorage.js";
import { storageProbe } from "./pgTenantStorage.js";
import { type StartedPglite } from "./pgTenantStorage.js";

/**
 * A Postgres deploy (`<Infra.AuroraPostgres />`) with a second cluster
 * (`<Infra.TenantStorage.AuroraPostgres>`): one handler, root on the deploy's cluster (the default
 * storage), tenant B on the second one because its `settings.storage` names it. Two PGlite
 * databases stand in for the clusters.
 */

const PG2 = "pg-2";
const B = "tenant-b";

const tableNames = async (knex: Knex): Promise<string[]> => {
    const result = await knex.raw(
        "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename"
    );
    return result.rows.map((row: { tablename: string }) => row.tablename);
};

describe("api-composition-aws-pg — a second Postgres storage", () => {
    let main: StartedPglite;
    let second: StartedPglite;
    let handler: ReturnType<typeof createAwsPgApiHandler>;
    let graphql: ReturnType<typeof createGraphql>;

    beforeAll(async () => {
        main = await startPglite();
        second = await startPglite();
        handler = createAwsPgApiHandler({
            extensions: () => [...postgresModules, grantFullAccess, storageProbe] as never,
            knex: main.createKnex(),
            createSetupKnex: () => main.createKnex(),
            tenantStorages: pgTenantStorages({ [PG2]: second })
        });
        graphql = createGraphql(handler);
    });

    afterAll(async () => {
        ServiceDiscovery.clear();
        await main.stop();
        await second.stop();
    });

    it("sets up both clusters on the schema-setup event, and stores the manifests on the default one", async () => {
        const result = await handler({
            [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: {
                serviceManifests: [{ name: "api", manifest: { url: "https://api.example.com" } }]
            }
        });

        expect(result.ok).toBe(true);
        // The default storage first, as it always ran, then the second cluster, each line named.
        expect(result.done).toEqual([
            "core",
            "auditLogs",
            "websockets",
            "cms",
            "aco",
            expect.stringMatching(/^idle_session_timeout /),
            "service manifests: api",
            `${PG2}: core`,
            `${PG2}: auditLogs`,
            `${PG2}: websockets`,
            `${PG2}: cms`,
            `${PG2}: aco`,
            expect.stringMatching(new RegExp(`^${PG2}: idle_session_timeout `))
        ]);

        const expected = [
            "webiny_core_tenants",
            "webiny_core_roles",
            "webiny_audit_logs",
            "webiny_cms_entries",
            "webiny_aco_folders"
        ];
        const mainKnex = main.createKnex();
        const secondKnex = second.createKnex();
        expect(await tableNames(mainKnex)).toEqual(expect.arrayContaining(expected));
        expect(await tableNames(secondKnex)).toEqual(expect.arrayContaining(expected));
        // Service discovery reads the default storage only: the manifests are stored there.
        expect(await pgRowsMentioning(mainKnex, "webiny_service_manifests", "api")).toHaveLength(1);
        expect(await pgRowsMentioning(secondKnex, "webiny_service_manifests", "")).toEqual([]);
    });

    it("runs root on the default cluster and tenant B on the second one", async () => {
        const install = await graphql("root", INSTALL, { installationInput: [] });
        expect(install.system.installSystem).toEqual({ data: true, error: null });

        await graphql("root", `mutation { createStorageTenant(id: "${B}", storage: "${PG2}") }`);
        expect((await graphql(B, "{ probeScope }")).probeScope).toEqual({
            tenant: B,
            storage: PG2
        });

        const write = `mutation Write($titles: [String!]!) { writeTenantData(titles: $titles) }`;
        await graphql("root", write, { titles: ["Root on the default cluster"] });
        expect(
            (await graphql(B, write, { titles: ["B on the second cluster"] })).writeTenantData
        ).toEqual(["B on the second cluster"]);

        const mainKnex = main.createKnex();
        const secondKnex = second.createKnex();
        const entries = "webiny_cms_entries";

        // Each tenant's entries in its own database only.
        expect(await pgRowsMentioning(mainKnex, entries, "Root on the default")).toHaveLength(1);
        expect(await pgRowsMentioning(secondKnex, entries, "Root on the default")).toEqual([]);
        expect(await pgRowsMentioning(secondKnex, entries, "B on the second")).toHaveLength(1);
        expect(await pgRowsMentioning(mainKnex, entries, "B on the second")).toEqual([]);

        // B's security and audit logs on the second cluster; its record on the default one.
        expect(await pgRowsMentioning(secondKnex, "webiny_core_roles", B)).not.toHaveLength(0);
        expect(await pgRowsMentioning(mainKnex, "webiny_core_roles", B)).toEqual([]);
        expect(
            await pgRowsMentioning(secondKnex, "webiny_audit_logs", `probe-log-${B}`)
        ).toHaveLength(1);
        expect(await pgRowsMentioning(mainKnex, "webiny_core_tenants", B)).toHaveLength(1);
        expect(await pgRowsMentioning(secondKnex, "webiny_core_tenants", B)).toEqual([]);
    });
});
