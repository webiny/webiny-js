import { afterAll } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Knex } from "knex";
import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { getTestOpenSearchClient } from "@webiny/api-opensearch/testing/index.js";
import { SQL_SCHEMA_SETUP_EVENT_IDENTIFIER } from "@webiny/api-composition-aws-pg";
import { createAwsDdbOsApiHandler } from "~/createWebinyApiHandler.js";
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
 * A DynamoDB + OpenSearch deploy with one `<Infra.TenantStorage.AuroraPostgres>`: one handler, root
 * on DynamoDB + OpenSearch (the default storage), tenant B on the Postgres storage (PGlite here) because its
 * `settings.storage` names it. The deploy sets the storage's schema up with the schema-setup event,
 * which a DynamoDB + OpenSearch handler answers once a Postgres storage is declared.
 */

const PG = "pg-1";
const B = "tenant-b";

/** Every DynamoDB item that mentions `text`. */
const ddbItemsMentioning = async (text: string) => {
    const result = await getDocumentClient().scan({ TableName: process.env.DB_TABLE as string });
    return (result.Items ?? []).filter(item => JSON.stringify(item).includes(text));
};

describe("api-composition-aws-ddb-os — a Postgres tenant storage", () => {
    let pglite: StartedPglite;
    let knex: Knex;
    let handler: ReturnType<typeof createAwsDdbOsApiHandler>;
    let graphql: ReturnType<typeof createGraphql>;

    beforeAll(async () => {
        pglite = await startPglite();
        handler = createAwsDdbOsApiHandler({
            extensions: () => [...postgresModules, grantFullAccess, storageProbe] as never,
            documentClient: getDocumentClient(),
            openSearchClient: getTestOpenSearchClient(),
            tenantStorages: pgTenantStorages({ [PG]: pglite })
        });
        graphql = createGraphql(handler);
    });

    afterAll(async () => {
        await knex?.destroy();
        await pglite.stop();
    });

    it("sets up the Postgres storage on the schema-setup event, and nothing for DynamoDB", async () => {
        const result = await handler({ [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: {} });

        expect(result.ok).toBe(true);
        expect(result.done.every((line: string) => line.startsWith(`${PG}: `))).toBe(true);
        expect(result.done).toEqual(
            expect.arrayContaining([`${PG}: core`, `${PG}: cms`, `${PG}: aco`])
        );
    });

    it("runs root on DynamoDB + OpenSearch and tenant B on Postgres, each tenant's data in its own storage", async () => {
        const install = await graphql("root", INSTALL, { installationInput: [] });
        expect(install.system.installSystem).toEqual({ data: true, error: null });

        await graphql("root", `mutation { createStorageTenant(id: "${B}", storage: "${PG}") }`);

        expect((await graphql("root", "{ probeScope }")).probeScope).toEqual({
            tenant: "root",
            storage: "default"
        });
        expect((await graphql(B, "{ probeScope }")).probeScope).toEqual({
            tenant: B,
            storage: PG
        });

        const write = `mutation Write($titles: [String!]!) { writeTenantData(titles: $titles) }`;
        expect(
            (await graphql("root", write, { titles: ["Root on DynamoDB"] })).writeTenantData
        ).toEqual(["Root on DynamoDB"]);
        expect((await graphql(B, write, { titles: ["B on Postgres"] })).writeTenantData).toEqual([
            "B on Postgres"
        ]);

        knex = pglite.createKnex();

        // Root's data is in DynamoDB, none of it in Postgres.
        expect(await ddbItemsMentioning("Root on DynamoDB")).not.toHaveLength(0);
        expect(await pgRowsMentioning(knex, "webiny_cms_entries", "Root on DynamoDB")).toEqual([]);

        // B's CMS, security, key-value and audit-log data is in Postgres, none of it in DynamoDB.
        expect(await pgRowsMentioning(knex, "webiny_cms_entries", "B on Postgres")).toHaveLength(1);
        expect(await pgRowsMentioning(knex, "webiny_core_roles", B)).not.toHaveLength(0);
        expect(await pgRowsMentioning(knex, "webiny_core_key_value", `probe-${B}`)).toHaveLength(1);
        expect(await pgRowsMentioning(knex, "webiny_audit_logs", `probe-log-${B}`)).toHaveLength(1);
        expect(await ddbItemsMentioning("B on Postgres")).toEqual([]);
        expect(await ddbItemsMentioning(`probe-log-${B}`)).toEqual([]);

        // B's record and its global key-value entry are root's data: in DynamoDB.
        expect(await pgRowsMentioning(knex, "webiny_core_tenants", B)).toEqual([]);
        expect(await pgRowsMentioning(knex, "webiny_core_key_value", `probe-global-${B}`)).toEqual(
            []
        );
        expect(await ddbItemsMentioning(`probe-global-${B}`)).not.toHaveLength(0);
    });
});
