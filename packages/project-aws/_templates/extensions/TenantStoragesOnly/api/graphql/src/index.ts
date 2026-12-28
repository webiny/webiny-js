/**
 * DI-native API GraphQL handler — tenant storages only (`<Infra.Core.TenantStorage.*>`), with no main
 * storage: root and every tenant's record are on the one marked with `default`.
 *
 * `ApplyTenantStoragesApiEntry` copies this file over the api workspace when the project marks a
 * tenant storage with `default`. The storages' connections come from the Secrets Manager secret the
 * deploy keeps them in, read at cold start. The same bundle answers the `WebinySqlSchemaSetup` event,
 * which the api deploy sends to set every storage up.
 *
 * Exports both the buffered (API Gateway) and the response-streaming (Function URL) handler; see the
 * DynamoDB variant of this file for why streaming needs its own Lambda function.
 */
import {
    createAwsPgTenantStoragesApiHandler,
    createAwsPgTenantStoragesStreamApiHandler
} from "@webiny/api-composition-aws-pg";
import { extensions } from "./extensions";

export const handler = createAwsPgTenantStoragesApiHandler({ extensions });

export const streamHandler = createAwsPgTenantStoragesStreamApiHandler({ extensions });
