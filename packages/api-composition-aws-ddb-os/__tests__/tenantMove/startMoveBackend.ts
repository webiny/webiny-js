import { SQL_SCHEMA_SETUP_EVENT_IDENTIFIER } from "@webiny/api-composition-aws-pg";
import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { getTestOpenSearchClient } from "@webiny/api-opensearch/testing/index.js";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { Extension as TenantManagerExtension } from "@webiny/tenant-manager/api/Extension.js";
import { createAwsDdbOsApiHandler } from "~/createWebinyApiHandler.js";
import { createCopyProbe } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/copyProbe.js";
import { createGraphql } from "../tenantStorages/pgTenantStorage.js";
import { INSTALL } from "../tenantStorages/pgTenantStorage.js";
import { pgTenantStorages } from "../tenantStorages/pgTenantStorage.js";
import { postgresModules } from "../tenantStorages/pgTenantStorage.js";
import { startPglite } from "../tenantStorages/pgTenantStorage.js";
import { LambdaTasks } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/LambdaTasks.js";
import type { MoveBackend } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/MoveBackend.js";
import { moveActions } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/moveProbe.js";

const PG = "pg-1";

const tenantManager = createRegisterExtensionPlugin(({ container }) => {
    TenantManagerExtension.register(container);
});

/* DynamoDB with OpenSearch, and a Postgres tenant storage. */
export const startMoveBackend = async (): Promise<MoveBackend> => {
    const pglite = await startPglite();
    const tasks = new LambdaTasks();
    const extensions = [
        ...postgresModules,
        tenantManager,
        createCopyProbe(moveActions),
        tasks.createExtension()
    ];
    const handler = createAwsDdbOsApiHandler({
        extensions: () => extensions as never,
        documentClient: getDocumentClient(),
        openSearchClient: getTestOpenSearchClient(),
        tenantStorages: pgTenantStorages({ [PG]: pglite })
    });
    await handler({ [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: {} });
    await createGraphql(handler)("root", INSTALL, { installationInput: [] });

    return {
        handler,
        tasks,
        source: "default",
        target: PG,
        knex: pglite.createKnex(),
        close: pglite.stop
    };
};
