/**
 * DI-native API GraphQL handler — DynamoDB + OpenSearch default storage, with the Postgres storages tenants can
 * be placed on (`<Infra.TenantStorage.AuroraPostgres>`).
 *
 * `ApplyTenantStoragesApiEntry` copies this file over the api workspace when the project declares a
 * storage. Root and every tenant without `settings.storage` run on the default storage; a tenant
 * whose `settings.storage` names a declared storage runs on its cluster. The storages' connections
 * come from `WEBINY_TENANT_STORAGES`, which the deploy sets on every API function. The same bundle
 * answers the `WebinySqlSchemaSetup` event, which the api deploy sends to set every storage up.
 *
 * Exports both the buffered (API Gateway) and the response-streaming (Function URL) handler; see the
 * DynamoDB variant of this file for why streaming needs its own Lambda function.
 */
import { createAwsDdbOsApiHandler } from "@webiny/api-composition-aws-ddb-os";
import { createAwsDdbOsStreamApiHandler } from "@webiny/api-composition-aws-ddb-os";
import { createAwsPgTenantStorages } from "@webiny/api-composition-aws-pg";
import { extensions } from "./extensions";

const tenantStorages = createAwsPgTenantStorages();

export const handler = createAwsDdbOsApiHandler({ extensions, tenantStorages });

export const streamHandler = createAwsDdbOsStreamApiHandler({ extensions, tenantStorages });
