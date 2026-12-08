import type { AwsTenantStorages } from "@webiny/api-composition-aws";
import type { CreateWebinyApiHandlerConfig as BaseConfig } from "@webiny/api-composition-aws";
import { getDocumentClient } from "@webiny/aws-sdk/client-dynamodb/index.js";
import { type DynamoDBDocument } from "@webiny/aws-sdk/client-dynamodb/index.js";
import { DynamoDBClientFeature } from "@webiny/db-dynamodb";
import { DynamoDBCoreFeature } from "@webiny/db-dynamodb";
import { RequestStorage } from "@webiny/api-core";
import { TenantStorageBackend } from "@webiny/api-core/exports/api/tenancy.js";
import { createDefaultTenantStorageBackend } from "@webiny/api-core/exports/api/tenancy.js";
import { ApiCoreDdbFeature } from "@webiny/api-core-ddb";
import { HeadlessCmsDdbEsStorageFeature } from "@webiny/api-headless-cms-ddb-es";
import { HeadlessCmsDdbEsTablesFeature } from "@webiny/api-headless-cms-ddb-es";
import { AuditLogsDdbFeature } from "@webiny/api-audit-logs-ddb";
import { AcoDdbFeature } from "@webiny/api-aco-ddb";
import { WebsocketsDdbFeature } from "@webiny/api-websockets-aws/ddb/index.js";
import { DbRegistryFeature } from "@webiny/db/exports/api/db.js";
import { type OpenSearchClientOptions } from "@webiny/api-opensearch";
import { createAwsOpenSearchClient } from "@webiny/api-opensearch-aws";
import { AwsOpenSearchClientFactoryFeature } from "@webiny/api-opensearch-aws";
import { OpenSearchClientFeature } from "@webiny/api-opensearch/features/OpenSearchClient/feature.js";
import { OpenSearchQueryBuilderOperatorFeature } from "@webiny/api-opensearch/features/OpenSearchQueryBuilderOperator/feature.js";
import { OpenSearchFieldFeature } from "@webiny/api-opensearch/features/OpenSearchField/feature.js";
import { OpenSearchIndexFeature } from "@webiny/api-opensearch/features/OpenSearchIndex/feature.js";

export type CreateAwsDdbOsApiHandlerConfig = Pick<BaseConfig, "extensions"> & {
    /**
     * DynamoDB document client. Defaults to the standard AWS client (`getDocumentClient()`).
     * Injectable so integration tests can point the handler at a local (dynalite) DynamoDB.
     */
    documentClient?: DynamoDBDocument;
    /**
     * OpenSearch client. Defaults to one built from `OPENSEARCH_*` env vars. Injectable so
     * integration tests can point the handler at a local OpenSearch.
     */
    openSearchClient?: ReturnType<typeof createAwsOpenSearchClient>;
    /**
     * Extra storages tenants can be placed on, next to DynamoDB, which stays the default storage
     * (root's): `createAwsPgTenantStorages()` from `@webiny/api-composition-aws-pg`, for the
     * storages the deploy declares. Only the tenants whose `settings.storage` names one run on it.
     */
    tenantStorages?: AwsTenantStorages;
};

const openSearchClientFromEnv = () => {
    const osUsername = process.env.OPENSEARCH_USERNAME;
    const osPassword = process.env.OPENSEARCH_PASSWORD;

    const openSearchClientOptions: OpenSearchClientOptions = {
        endpoint: `https://${process.env.OPENSEARCH_ENDPOINT}`
    };
    // Basic auth for local / self-managed OpenSearch; when absent the client falls back to AWS SigV4.
    if (osUsername && osPassword) {
        openSearchClientOptions.auth = {
            username: osUsername,
            password: osPassword
        };
    }

    return createAwsOpenSearchClient(openSearchClientOptions);
};

/**
 * The storage half of the composition, shared by the buffered, streaming and web function entry
 * points so they cannot drift.
 *
 * The root gets what the process shares: the DynamoDB and OpenSearch clients, the OpenSearch core,
 * and the CMS tables and entities. Every storage feature registers in each tenant scope on the
 * default storage (`RequestStorage`), so a scope on another storage gets none of these storages'
 * features, decorators or tasks.
 */
export function storageConfig(
    config: CreateAwsDdbOsApiHandlerConfig
): Pick<BaseConfig, "extensions" | "registerRootStorage"> {
    return {
        extensions: config.extensions,
        registerRootStorage: async container => {
            // Built here, in `root`, rather than at factory time: one bundle exports both the buffered
            // and the streaming handler, so eager clients would be created twice per cold start.
            const documentClient = config.documentClient ?? getDocumentClient();
            const openSearchClient = config.openSearchClient ?? openSearchClientFromEnv();

            DynamoDBClientFeature.register(container, documentClient);

            // ── OpenSearch core (client + query-builder operators + fields + index registries) ──
            // The DDB+ES CMS storage resolves all of these.
            OpenSearchClientFeature.register(container, openSearchClient);
            AwsOpenSearchClientFactoryFeature.register(container);
            OpenSearchQueryBuilderOperatorFeature.register(container);
            OpenSearchFieldFeature.register(container);
            OpenSearchIndexFeature.register(container);

            // DbRegistry holds the DDB entities the DDB+ES CMS storage stages for OpenSearch sync. It is
            // container scoped; the CMS storage adds its entities to the registry of every scope on it.
            DbRegistryFeature.register(container);

            HeadlessCmsDdbEsTablesFeature.register(container);

            container.registerInstance(RequestStorage, {
                register(scope) {
                    DynamoDBCoreFeature.register(scope, { documentClient });
                    ApiCoreDdbFeature.register(scope, { documentClient });
                    // CMS uses the DynamoDB+OpenSearch storage; the rest stay DynamoDB-only.
                    HeadlessCmsDdbEsStorageFeature.register(scope);
                    AuditLogsDdbFeature.register(scope, {});
                    AcoDdbFeature.register(scope);
                    WebsocketsDdbFeature.register(scope);
                }
            });

            // The default storage's family, for the storages a tenant can be placed on.
            container.registerInstance(
                TenantStorageBackend,
                createDefaultTenantStorageBackend({
                    type: "dynamodb-opensearch",
                    label: "DynamoDB + OpenSearch"
                })
            );

            // After the default storage: an extra storage's backend never replaces its parts.
            await config.tenantStorages?.register(container);
        }
    };
}
