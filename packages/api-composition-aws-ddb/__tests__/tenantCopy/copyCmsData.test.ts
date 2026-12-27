import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { SQL_SCHEMA_SETUP_EVENT_IDENTIFIER } from "@webiny/api-composition-aws-pg";
import { createAwsDdbApiHandler } from "~/createWebinyApiHandler.js";
import { cmsCopyProbe } from "./contract/cmsCopyProbe.js";
import type { CmsCopyBackend } from "./contract/CmsCopyBackend.js";
import { describeCmsCopyContract } from "./contract/describeCmsCopyContract.js";
import { createGraphql } from "../tenantStorages/pgTenantStorage.js";
import { INSTALL } from "../tenantStorages/pgTenantStorage.js";
import { pgTenantStorages } from "../tenantStorages/pgTenantStorage.js";
import { postgresModules } from "../tenantStorages/pgTenantStorage.js";
import { startPglite } from "../tenantStorages/pgTenantStorage.js";

const PG = "pg-1";

const start = async (): Promise<CmsCopyBackend> => {
    const pglite = await startPglite();
    const handler = createAwsDdbApiHandler({
        extensions: () => [...postgresModules, cmsCopyProbe] as never,
        documentClient: getDocumentClient(),
        tenantStorages: pgTenantStorages({ [PG]: pglite })
    });
    const graphql = createGraphql(handler);
    await handler({ [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: {} });
    await graphql("root", INSTALL, { installationInput: [] });

    return {
        graphql: (query, variables) => graphql("root", query, variables),
        source: "default",
        target: PG,
        knex: pglite.createKnex(),
        close: pglite.stop
    };
};

describeCmsCopyContract("DynamoDB to Postgres", start);

const probe = (backend: CmsCopyBackend, action: string, args: Record<string, unknown>) => {
    const query = `mutation Probe($action: String!, $args: JSON!) {
        copyProbe(action: $action, args: $args)
    }`;
    return backend.graphql(query, { action, args });
};

describe("copying text that Postgres can't store", () => {
    it("copies the entry without those characters", async () => {
        const backend = await start();
        const tenant = "with-odd-text";
        await probe(backend, "createTenant", { tenant, storage: "default" });
        await probe(backend, "write", { tenant });
        await probe(backend, "createEntry", {
            tenant,
            id: "odd",
            values: { title: "a\u0000b\ud83d", body: "c\u0000d" }
        });

        await probe(backend, "copy", { tenant, source: "default", target: PG });
        const row = await backend.knex("webiny_cms_entries").where({ id: "odd#0001" }).first();
        expect(row.data.values).toEqual({ "text@title": "ab\ufffd", "long-text@body": "cd" });
        await backend.close();
    });
});

describe("copying a tenant's CMS data to DynamoDB", () => {
    it("is refused before anything is written", async () => {
        const backend = await start();
        const createTenant = { tenant: "on-postgres", storage: PG };
        const copy = { tenant: "on-postgres", source: PG, target: "default" };

        await probe(backend, "createTenant", createTenant);
        await expect(probe(backend, "copy", copy)).rejects.toThrow(
            "it can't import content model groups, content models, content entries"
        );
        await backend.close();
    });
});
