/**
 * Webiny API handler for AWS Lambda with DynamoDB + OpenSearch storage.
 *
 * Thin variant over the storage-agnostic base (@webiny/api-composition-aws): same DynamoDB storage as the
 * `-ddb` variant for core/audit-logs/ACO/websockets, but CMS uses the DynamoDB+OpenSearch storage
 * (`HeadlessCmsDdbEsStorageFeature`), and the OpenSearch core and `DbRegistryFeature` are registered in
 * the root too. The storage features register in each tenant scope, so every scope gets its own
 * per-request state (the DataLoaders, the OpenSearch field indexes, its DbRegistry).
 */
import { createWebinyApiHandler as createBaseHandler } from "@webiny/api-composition-aws";
import { createWebinyStreamApiHandler as createBaseStreamHandler } from "@webiny/api-composition-aws";
import { storageConfig } from "./storageConfig.js";
import type { CreateAwsDdbOsApiHandlerConfig } from "./storageConfig.js";

export type { CreateAwsDdbOsApiHandlerConfig };

export function createAwsDdbOsApiHandler(config: CreateAwsDdbOsApiHandlerConfig) {
    return createBaseHandler(storageConfig(config));
}

/**
 * Response-streaming counterpart, for the Lambda function whose Function URL uses
 * `InvokeMode: RESPONSE_STREAM`. Identical storage; only the transport differs.
 */
export function createAwsDdbOsStreamApiHandler(config: CreateAwsDdbOsApiHandlerConfig) {
    return createBaseStreamHandler(storageConfig(config));
}
