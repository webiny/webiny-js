import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { getTestOpenSearchClient } from "@webiny/api-opensearch/testing/index.js";
import { SQL_SCHEMA_SETUP_EVENT_IDENTIFIER } from "@webiny/api-composition-aws-pg";
import { createAwsDdbOsApiHandler } from "~/createWebinyApiHandler.js";
import { cmsCopyProbe } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/cmsCopyProbe.js";
import { describeCmsCopyContract } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/describeCmsCopyContract.js";
import { createGraphql } from "../tenantStorages/pgTenantStorage.js";
import { INSTALL } from "../tenantStorages/pgTenantStorage.js";
import { pgTenantStorages } from "../tenantStorages/pgTenantStorage.js";
import { postgresModules } from "../tenantStorages/pgTenantStorage.js";
import { startPglite } from "../tenantStorages/pgTenantStorage.js";

const PG = "pg-1";

describeCmsCopyContract("DynamoDB + OpenSearch to Postgres", async () => {
    const pglite = await startPglite();
    const handler = createAwsDdbOsApiHandler({
        extensions: () => [...postgresModules, cmsCopyProbe] as never,
        documentClient: getDocumentClient(),
        openSearchClient: getTestOpenSearchClient(),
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
});
