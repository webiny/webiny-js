import { SQL_SCHEMA_SETUP_EVENT_IDENTIFIER } from "@webiny/api-composition-aws-pg";
import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { Extension as TenantManagerExtension } from "@webiny/tenant-manager/api/Extension.js";
import { createAwsDdbApiHandler } from "~/createWebinyApiHandler.js";
import { createCopyProbe } from "../tenantCopy/contract/copyProbe.js";
import { createGraphql } from "../tenantStorages/pgTenantStorage.js";
import { INSTALL } from "../tenantStorages/pgTenantStorage.js";
import { pgTenantStorages } from "../tenantStorages/pgTenantStorage.js";
import { postgresModules } from "../tenantStorages/pgTenantStorage.js";
import { startPglite } from "../tenantStorages/pgTenantStorage.js";
import { LambdaTasks } from "./contract/LambdaTasks.js";
import type { MoveBackend } from "./contract/MoveBackend.js";
import { moveActions } from "./contract/moveProbe.js";

const PG = "pg-1";

const tenantManager = createRegisterExtensionPlugin(({ container }) => {
    TenantManagerExtension.register(container);
});

/* Root on DynamoDB, and a Postgres tenant storage. */
export const startMoveBackend = async (moreExtensions: unknown[] = []): Promise<MoveBackend> => {
    const pglite = await startPglite();
    const tasks = new LambdaTasks();
    const extensions = [
        ...postgresModules,
        tenantManager,
        createCopyProbe(moveActions),
        ...moreExtensions,
        tasks.createExtension()
    ];
    const handler = createAwsDdbApiHandler({
        extensions: () => extensions as never,
        documentClient: getDocumentClient(),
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
