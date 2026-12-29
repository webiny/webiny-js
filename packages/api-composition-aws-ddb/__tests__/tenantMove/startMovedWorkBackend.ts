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
import type { MovedWorkBackend } from "./contract/describeMovedWorkContract.js";
import { LambdaSchedules } from "./contract/LambdaSchedules.js";
import { LambdaTasks } from "./contract/LambdaTasks.js";
import { createMovedWorkProbe } from "./contract/movedWorkProbe.js";

const SOURCE_PG = "pg-1";
const TARGET_PG = "pg-2";

const tenantManager = createRegisterExtensionPlugin(({ container }) => {
    TenantManagerExtension.register(container);
});

/* Root on DynamoDB, and two Postgres tenant storages. */
export const startMovedWorkBackend = async (
    source: "dynamodb" | "postgres"
): Promise<MovedWorkBackend> => {
    const sourcePglite = await startPglite();
    const targetPglite = await startPglite();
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
    const storages = { [SOURCE_PG]: sourcePglite, [TARGET_PG]: targetPglite };
    const handler = createAwsDdbApiHandler({
        extensions: () => extensions as never,
        documentClient: getDocumentClient(),
        tenantStorages: pgTenantStorages(storages)
    });
    await handler({ [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: {} });
    await createGraphql(handler)("root", INSTALL, { installationInput: [] });

    return {
        handler,
        tasks,
        schedules,
        hooks: probe.hooks,
        source: source === "dynamodb" ? "default" : SOURCE_PG,
        target: TARGET_PG,
        knex: targetPglite.createKnex(),
        close: async () => {
            await sourcePglite.stop();
            await targetPglite.stop();
        }
    };
};
