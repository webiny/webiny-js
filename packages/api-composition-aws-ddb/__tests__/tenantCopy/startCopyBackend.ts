import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { SQL_SCHEMA_SETUP_EVENT_IDENTIFIER } from "@webiny/api-composition-aws-pg";
import { createAwsDdbApiHandler } from "~/createWebinyApiHandler.js";
import type { CopyBackend } from "./contract/CopyBackend.js";
import { createCopyProbe } from "./contract/copyProbe.js";
import { createGraphql } from "../tenantStorages/pgTenantStorage.js";
import { INSTALL } from "../tenantStorages/pgTenantStorage.js";
import { pgTenantStorages } from "../tenantStorages/pgTenantStorage.js";
import { postgresModules } from "../tenantStorages/pgTenantStorage.js";
import { startPglite } from "../tenantStorages/pgTenantStorage.js";

const PG = "pg-1";

/* DynamoDB, and a Postgres tenant storage. */
export const startCopyBackend = async (): Promise<CopyBackend> => {
    const pglite = await startPglite();
    const handler = createAwsDdbApiHandler({
        extensions: () => [...postgresModules, createCopyProbe()] as never,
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
        areKeyValuesCountedByCopy: true,
        knex: pglite.createKnex(),
        close: pglite.stop
    };
};
