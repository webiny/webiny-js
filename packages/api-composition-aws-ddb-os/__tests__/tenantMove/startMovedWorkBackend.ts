import { SQL_SCHEMA_SETUP_EVENT_IDENTIFIER } from "@webiny/api-composition-aws-pg";
import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { getTestOpenSearchClient } from "@webiny/api-opensearch/testing/index.js";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { Extension as TenantManagerExtension } from "@webiny/tenant-manager/api/Extension.js";
import { createAwsDdbOsApiHandler } from "~/createWebinyApiHandler.js";
import { createCopyProbe } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/copyProbe.js";
import type { MovedWorkBackend } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/describeMovedWorkContract.js";
import { LambdaSchedules } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/LambdaSchedules.js";
import { LambdaTasks } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/LambdaTasks.js";
import { createMovedWorkProbe } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/movedWorkProbe.js";
import { createGraphql } from "../tenantStorages/pgTenantStorage.js";
import { INSTALL } from "../tenantStorages/pgTenantStorage.js";
import { pgTenantStorages } from "../tenantStorages/pgTenantStorage.js";
import { postgresModules } from "../tenantStorages/pgTenantStorage.js";
import { startPglite } from "../tenantStorages/pgTenantStorage.js";

const PG = "pg-1";

const tenantManager = createRegisterExtensionPlugin(({ container }) => {
    TenantManagerExtension.register(container);
});

/* DynamoDB with OpenSearch, and a Postgres tenant storage. */
export const startMovedWorkBackend = async (): Promise<MovedWorkBackend> => {
    const pglite = await startPglite();
    const tasks = new LambdaTasks();
    const schedules = new LambdaSchedules();
    const probe = createMovedWorkProbe();
    const extensions = [
        ...postgresModules,
        tenantManager,
        createCopyProbe(probe.actions),
        probe.extension,
        tasks.createExtension(),
        schedules.createExtension()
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
        schedules,
        hooks: probe.hooks,
        source: "default",
        target: PG,
        knex: pglite.createKnex(),
        close: pglite.stop
    };
};
