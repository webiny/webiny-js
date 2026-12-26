import { startWebinyWebApi } from "@webiny/api-composition-aws";
import { storageConfig } from "./storageConfig.js";
import type { CreateAwsPgApiHandlerConfig } from "./storageConfig.js";
import { tenantStoragesOnlyConfig } from "./tenantStorages/tenantStoragesOnlyConfig.js";
import type { CreateAwsPgTenantStoragesApiHandlerConfig } from "./tenantStorages/tenantStoragesOnlyConfig.js";

/**
 * Starts the HTTP server for the Lambda web function. Same storage as the Lambda handlers; only the
 * transport differs.
 */
export function startAwsPgWebApi(config: CreateAwsPgApiHandlerConfig) {
    return startWebinyWebApi(storageConfig(config));
}

/** The same, for an API with tenant storages only (`createAwsPgTenantStoragesApiHandler`). */
export function startAwsPgTenantStoragesWebApi(config: CreateAwsPgTenantStoragesApiHandlerConfig) {
    return startWebinyWebApi(tenantStoragesOnlyConfig(config));
}
