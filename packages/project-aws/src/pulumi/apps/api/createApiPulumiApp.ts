import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import pick from "lodash/pick.js";
import { createPulumiApp, isResourceOfType, type PulumiApp } from "@webiny/pulumi";
import {
    ApiBackgroundTask,
    ApiCloudfront,
    ApiFileManager,
    ApiGateway,
    ApiGraphql,
    ApiGraphqlStream,
    ApiWebsocket,
    CoreOutput,
    VpcConfig
} from "~/pulumi/apps/index.js";
import { ApiGraphqlWeb } from "~/pulumi/apps/index.js";
import type { GraphqlWebVpc } from "~/pulumi/apps/index.js";
import {
    addDomainsUrlsOutputs,
    withCommonLambdaEnvVariables,
    withServiceManifest
} from "~/pulumi/utils/index.js";
import { getEnvVariableAwsRegion } from "~/pulumi/env/awsRegion.js";
// import { attachSyncSystem } from "../syncSystem/api/index.js";
import { applyAwsResourceTags, getAwsAccountId } from "~/pulumi/apps/awsUtils.js";
import {
    addServiceManifestTableItems,
    type WithServiceManifest
} from "~/pulumi/utils/withServiceManifest.js";
import { ApiScheduler } from "~/pulumi/apps/api/ApiScheduler.js";
import { getAwsProjectSdk } from "~/pulumi/getAwsProjectSdk.js";
import { getVpcConfigFromExtension } from "~/pulumi/apps/extensions/getVpcConfigFromExtension.js";
import { isVpcEnabled } from "~/pulumi/apps/extensions/isVpcEnabled.js";
import { isWebFunctionEnabled } from "~/pulumi/apps/extensions/isWebFunctionEnabled.js";
import { getOsConfigFromExtension } from "~/pulumi/apps/extensions/getOsConfigFromExtension.js";
import { PostgresDatabaseConfig } from "~/pulumi/apps/extensions/PostgresDatabaseConfig.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";
import { projectUsesPostgres } from "~/pulumi/apps/extensions/projectUsesPostgres.js";
import {
    ApiSchemaSetup,
    getPostgresLambdaEnvFromCore,
    getSchemaSetupServiceManifests,
    LAMBDA_RDS_CA_CERTS
} from "./ApiSchemaSetup.js";
import { ApiTenantStoragesSecret } from "./ApiTenantStoragesSecret.js";
import { getDeclaredTenantStorages } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";
import { createApiServiceManifests } from "./apiServiceManifests.js";
import { addDynamoDbOutputs, getDynamoDbLambdaEnv } from "./apiDynamoDb.js";
import { handleGuardDutyEvents } from "./handleGuardDutyEvents.js";
import {
    ApiPulumi,
    SetApiCustomDomains
} from "@webiny/project-extensions-aws/abstractions/features/pulumi/index.js";
import { apiPulumi } from "~/pulumi/features/ApiPulumi/index.js";
import { DefaultSetApiCustomDomains } from "~/pulumi/features/DefaultSetApiCustomDomains.js";
import { ApiCustomDomains as apiCustomDomainsExt } from "@webiny/project-extensions-aws/extensions/ApiCustomDomains.js";
import { applyCustomDomain } from "~/pulumi/apps/customDomain.js";

export type ApiPulumiApp = ReturnType<typeof createApiPulumiApp>;

export const createApiPulumiApp = () => {
    const baseApp = createPulumiApp({
        name: "api",
        path: "apps/api",
        program: async (app: PulumiApp & WithServiceManifest) => {
            const sdk = await getAwsProjectSdk();
            const projectConfig = await sdk.getProjectConfig();

            const pulumiResourceNamePrefix = await sdk.getPulumiResourceNamePrefix();
            const vpcExtensionsConfig = getVpcConfigFromExtension(projectConfig);
            const openSearchExtensionConfig = getOsConfigFromExtension(projectConfig);
            const postgresConfig = PostgresDatabaseConfig.fromExtension(projectConfig);
            // The default storage is a Postgres one: that main storage, or a tenant storage marked
            // with `default`, which the API connects to as to every tenant storage.
            const usesPostgres = DefaultStorage.isPostgresIn(projectConfig);
            // The Aurora cluster the core app creates. Not an external database: its provider's
            // extension (an `ApiPulumi` one) gives the functions their connection.
            const usesCoreCluster = postgresConfig?.usesCoreCluster() === true;
            // Extra Postgres storages tenants can be placed on:
            // `<Infra.Core.TenantStorage.AuroraPostgres>` clusters the core creates, and external
            // ones whose provider connects the API.
            const tenantStorages = getDeclaredTenantStorages(projectConfig);
            const hasTenantStorages = tenantStorages.length > 0;
            // The clusters on Amazon RDS among them, verified with the RDS certificates.
            const hasAuroraTenantStorages = tenantStorages.some(storage => storage.ownsCluster());

            let searchEngineParams: typeof openSearchExtensionConfig | null = null;

            if (openSearchExtensionConfig) {
                searchEngineParams = openSearchExtensionConfig;
            }

            if (searchEngineParams) {
                const params = searchEngineParams;
                if (typeof params === "object") {
                    if (params.endpoint) {
                        process.env.OPENSEARCH_ENDPOINT = params.endpoint;
                    }

                    if (params.domainName) {
                        process.env.AWS_OS_DOMAIN_NAME = params.domainName;
                    }

                    if (params.indexPrefix) {
                        process.env.OPENSEARCH_INDEX_PREFIX = params.indexPrefix;
                    }

                    if (params.sharedIndexes) {
                        process.env.OPENSEARCH_SHARED_INDEXES = "true";
                    }

                    if (params.username) {
                        process.env.OPENSEARCH_USERNAME = params.username;
                    }

                    if (params.password) {
                        process.env.OPENSEARCH_PASSWORD = params.password;
                    }
                }
            }

            if (pulumiResourceNamePrefix) {
                app.onResource(resource => {
                    if (!resource.name.startsWith(pulumiResourceNamePrefix)) {
                        resource.name = `${pulumiResourceNamePrefix}${resource.name}`;
                    }
                });
            }

            // <-------------------- Enterprise start -------------------->
            app.addHandler(async () => {
                const featureFlags = await sdk.getFeatureFlags();

                const usingAdvancedVpcParams =
                    vpcExtensionsConfig && typeof vpcExtensionsConfig !== "boolean";

                if (featureFlags.isEnabled("fileManager.threatDetection")) {
                    handleGuardDutyEvents(app as ApiPulumiApp);
                }

                // Not using advanced VPC params? Then immediately exit.
                if (usingAdvancedVpcParams) {
                    const { onResource, addResource } = app;
                    const { useExistingVpc } = vpcExtensionsConfig;

                    // 1. We first deal with "existing VPC" setup.
                    if (useExistingVpc) {
                        if (!useExistingVpc.lambdaFunctionsVpcConfig) {
                            throw new Error(
                                "Cannot specify `useExistingVpc` parameter because the `lambdaFunctionsVpcConfig` parameter wasn't provided."
                            );
                        }

                        onResource(resource => {
                            if (isResourceOfType(resource, aws.lambda.Function)) {
                                const canUseVpc = resource.meta.canUseVpc !== false;
                                if (canUseVpc) {
                                    resource.config.vpcConfig(
                                        useExistingVpc!.lambdaFunctionsVpcConfig
                                    );
                                }
                            }

                            if (isResourceOfType(resource, aws.iam.Role)) {
                                if (resource.meta.isLambdaFunctionRole) {
                                    addResource(aws.iam.RolePolicyAttachment, {
                                        name: `${resource.name}-vpc-access-execution-role`,
                                        config: {
                                            role: resource.output.name,
                                            policyArn:
                                                aws.iam.ManagedPolicy
                                                    .AWSLambdaVPCAccessExecutionRole
                                        }
                                    });
                                }
                            }
                        });
                    }
                }
            });
            // <-------------------- Enterprise end -------------------->

            // Overrides must be applied via a handler, registered at the very start of the program.
            // By doing this, we're ensuring user's adjustments are not applied to late.
            sdk.getContainer().registerComposite(apiPulumi);

            // Make the `SetApiCustomDomains` service injectable into user-defined `ApiPulumi`
            // implementations. This allows applying custom domains using dynamically created
            // Pulumi resources (e.g. ACM certificates), from within a single implementation file.
            // We register an instance (bound to the current `app`) so that user implementations
            // only need to pass the custom domain params - not the `app` itself.
            sdk.getContainer().registerInstance(
                SetApiCustomDomains,
                new DefaultSetApiCustomDomains(app as ApiPulumiApp)
            );

            const pulumiHandlers = sdk.getContainer().resolve(ApiPulumi);

            app.addHandler(() => {
                return pulumiHandlers.execute(app as ApiPulumiApp);
            });

            const isProduction = app.env.isProduction;

            // Register core output as a module available to all the other modules
            const core = app.addModule(CoreOutput);

            // Register VPC config module to be available to other modules.
            const vpcEnabled = isVpcEnabled(vpcExtensionsConfig, isProduction);
            const vpcConfig = app.addModule(VpcConfig, {
                enabled: vpcEnabled
            });

            // With extra storages: their connections, read by every API function at cold start.
            // External storages' providers add their own entries (`addTenantStorageEntries`).
            const tenantStoragesSecret = hasTenantStorages
                ? app.addModule(ApiTenantStoragesSecret)
                : null;

            // Shared by the buffered `graphql` function and its response-streaming twin: both run the
            // same code bundle, so they must see the same environment.
            const dynamoDbEnv = getDynamoDbLambdaEnv(core, usesPostgres);
            const graphqlEnv = {
                COGNITO_REGION: getEnvVariableAwsRegion(),
                COGNITO_USER_POOL_ID: core.cognitoUserPoolId,
                // The core's DynamoDB tables: none with a Postgres default storage.
                ...dynamoDbEnv,
                OPENSEARCH_ENDPOINT: core.opensearchDomainEndpoint,

                // Not required. Useful for testing purposes / ephemeral environments.
                // https://www.webiny.com/docs/key-topics/ci-cd/testing/slow-ephemeral-environments
                OPENSEARCH_INDEX_PREFIX: process.env.OPENSEARCH_INDEX_PREFIX,
                OPENSEARCH_SHARED_INDEXES: process.env.OPENSEARCH_SHARED_INDEXES,
                OPENSEARCH_USERNAME: process.env.OPENSEARCH_USERNAME,
                OPENSEARCH_PASSWORD: process.env.OPENSEARCH_PASSWORD,

                S3_BUCKET: core.fileManagerBucketId,
                EVENT_BUS: core.eventBusArn,
                // TODO: move to okta plugin
                OKTA_ISSUER: process.env["OKTA_ISSUER"],

                // With `<Infra.Core.AuroraPostgres />`: the database the API runs on. The
                // background-task, fm-download and schema-setup functions copy this function's env.
                ...(usesCoreCluster ? getPostgresLambdaEnvFromCore(core) : {}),

                ...tenantStoragesSecret?.env,

                // The plain Lambda functions verify the Aurora clusters among them with it. The web
                // function's env replaces it with the bundle shipped in its code.
                ...(hasAuroraTenantStorages ? { NODE_EXTRA_CA_CERTS: LAMBDA_RDS_CA_CERTS } : {})
            };

            const graphql = app.addModule(ApiGraphql, { env: graphqlEnv });

            // Second Lambda function off the same bundle, fronted by a Function URL instead of API
            // Gateway, because API Gateway buffers the whole response and cannot stream. Added before
            // ApiCloudfront, which resolves this module to wire the `/stream/*` origin and behavior.
            const graphqlStream = app.addModule(ApiGraphqlStream, { env: graphqlEnv });

            // On unless the project sets `<Infra.Api.WebFunction enabled={false} />`. With it, the API's
            // HTTP routes go to the web function and there is no HTTP API Gateway; without it, the
            // previous setup. Added before ApiCloudfront, which routes to whichever exists.
            const webFunctionEnabled = isWebFunctionEnabled(projectConfig);
            let graphqlWeb: ApiGraphqlWeb | undefined;
            if (webFunctionEnabled) {
                let graphqlWebVpc: GraphqlWebVpc | null = null;
                const useExistingVpc =
                    typeof vpcExtensionsConfig === "object" && vpcExtensionsConfig.useExistingVpc;
                if (useExistingVpc) {
                    // Same subnets and security groups the enterprise handler above gives the
                    // regular Lambdas.
                    graphqlWebVpc = useExistingVpc.lambdaFunctionsVpcConfig;
                } else if (vpcEnabled) {
                    const functionVpcConfig = vpcConfig.functionVpcConfig;
                    // `pulumi.output` unwraps the nested inputs into a plain `string[]` output.
                    const subnetIds = pulumi.output(functionVpcConfig.subnetIds);
                    const securityGroupIds = pulumi.output(functionVpcConfig.securityGroupIds);
                    graphqlWebVpc = { subnetIds, securityGroupIds };
                }

                const webFunctionDatabase = PostgresDatabaseConfig.forWebFunction(projectConfig);
                graphqlWeb = app.addModule(ApiGraphqlWeb, {
                    namePrefix: pulumiResourceNamePrefix ?? "",
                    vpc: graphqlWebVpc,
                    // With Postgres, a bigger pool than the plain Lambdas' 1, for each Postgres storage.
                    env: PostgresDatabaseConfig.webFunctionEnv(webFunctionDatabase, {
                        tenantStorages: hasTenantStorages,
                        auroraTenantStorages: hasAuroraTenantStorages
                    }),
                    // With an external Postgres, no more requests per environment than its pool.
                    maxConcurrencyPerEnvironment:
                        PostgresDatabaseConfig.webFunctionConcurrency(webFunctionDatabase)
                });
                app.addOutputs({
                    graphqlWebFunctionName: graphqlWeb.fn.output.functionName,
                    graphqlWebEndpointDomain: graphqlWeb.endpoint.output.domainName,
                    // Read by `webiny watch` to publish its forwarder revision.
                    graphqlWebEndpointName: graphqlWeb.endpoint.output.endpointName,
                    graphqlWebCodeBucket: graphqlWeb.codeBucket.output.id
                });
            }

            const websocket = app.addModule(ApiWebsocket);

            const fileManager = app.addModule(ApiFileManager, {
                env: pick(dynamoDbEnv, ["DB_TABLE", "DB_TABLE_AUDIT_LOGS"]),
                functionUrl: webFunctionEnabled
            });

            let apiGateway: ApiGateway | undefined;
            if (!webFunctionEnabled) {
                apiGateway = createApiGateway(app, graphql, fileManager);
            }

            const cloudfront = app.addModule(ApiCloudfront);

            const backgroundTask = app.addModule(ApiBackgroundTask);
            const scheduler = app.addModule(ApiScheduler);

            // With a Postgres default storage, every deploy sets the database up and stores the
            // service manifests: the core's (from its stack output), then the api's own: `api`
            // and `scheduler` (see below) and any an extension adds with `addServiceManifest`. With
            // extra storages, it sets every storage up too; on a DynamoDB default the manifests
            // stay in DynamoDB.
            const schemaSetup =
                usesPostgres || hasTenantStorages
                    ? app.addModule(ApiSchemaSetup, {
                          postgres: usesCoreCluster ? core : undefined,
                          tenantStorages: hasAuroraTenantStorages
                              ? core.apply(output => output.storages)
                              : undefined,
                          tenantStoragesSecret: tenantStoragesSecret ?? undefined,
                          serviceManifests: usesPostgres
                              ? pulumi
                                    .all([core.serviceManifests, app.getServiceManifests()])
                                    .apply(([coreManifests, apiManifests]) =>
                                        getSchemaSetupServiceManifests(coreManifests, apiManifests)
                                    )
                              : []
                      })
                    : null;

            const [apiCustomDomains] = projectConfig.extensionsByType(apiCustomDomainsExt);
            if (apiCustomDomains) {
                const { domains, sslMethod, certificateArn, minimumProtocolVersion } =
                    apiCustomDomains.params;
                applyCustomDomain(cloudfront, {
                    domains,
                    sslSupportMethod: sslMethod,
                    acmCertificateArn: certificateArn,
                    minimumProtocolVersion
                });
            }

            app.addOutputs({
                awsAccountId: getAwsAccountId(app),
                region: aws.config.region,
                cognitoUserPoolId: core.cognitoUserPoolId,
                cognitoAppClientId: core.cognitoAppClientId,
                cognitoUserPoolPasswordPolicy: core.cognitoUserPoolPasswordPolicy,
                graphqlLambdaName: graphql.functions.graphql.output.name,
                graphqlLambdaRole: graphql.role.output.arn,
                graphqlLambdaRoleName: graphql.role.output.name,
                graphqlStreamLambdaName: graphqlStream.functions.graphqlStream.output.name,
                graphqlStreamFunctionUrl: graphqlStream.functionUrl.output.functionUrl,
                backgroundTaskLambdaArn: backgroundTask.backgroundTask.output.arn,
                backgroundTaskStepFunctionArn: backgroundTask.stepFunction.output.arn,
                fileManagerDownloadLambdaArn: fileManager.functions.download.output.arn,
                websocketApiId: websocket.websocketApi.output.id,
                websocketApiUrl: websocket.websocketApiUrl,
                schedulerLambdaInvokeRole: scheduler.invokeRole.output.arn
            });

            // The core's DynamoDB tables: none with a Postgres default storage.
            addDynamoDbOutputs(app, core, usesPostgres);

            if (schemaSetup) {
                app.addOutputs({
                    schemaSetupLambdaArn: schemaSetup.functions.schemaSetup.output.arn
                });
            }

            // Only add `dynamoDbOpensearchTable` output if using search engine (ES/OS).
            if (searchEngineParams) {
                app.addOutputs({
                    dynamoDbOpensearchTable: core.opensearchDynamodbTableName
                });
            }

            app.addHandler(() => {
                addDomainsUrlsOutputs({
                    app,
                    cloudfrontDistribution: cloudfront,
                    map: {
                        distributionDomain: "cloudfrontApiDomain",
                        distributionUrl: "cloudfrontApiUrl",
                        usedDomain: "apiDomain",
                        usedUrl: "apiUrl"
                    }
                });
            });
            // /**
            //  * We need to attach the Sync System if it exists.
            //  */
            // await attachSyncSystem({
            //     app,
            //     core,
            //     env: app.params.run.env
            // });

            // Applies internal and user-defined AWS tags.
            await applyAwsResourceTags("api");

            return {
                fileManager,
                graphql,
                graphqlStream,
                graphqlWeb,
                apiGateway,
                websocket,
                cloudfront,
                backgroundTask,
                scheduler,
                schemaSetup,
                tenantStoragesSecret
            };
        }
    });

    const app = withServiceManifest(withCommonLambdaEnvVariables(baseApp), async manifests => {
        // With Postgres, the schema-setup invocation stores them (see `ApiSchemaSetup` above).
        if (await projectUsesPostgres()) {
            return;
        }
        addServiceManifestTableItems(baseApp, manifests);
    });

    app.addHandler(() => {
        for (const manifest of createApiServiceManifests(baseApp.resources)) {
            app.addServiceManifest(manifest);
        }
    });

    return app;
};

/**
 * The HTTP API Gateway, used only with `<Infra.Api.WebFunction enabled={false} />`.
 */
function createApiGateway(app: PulumiApp, graphql: ApiGraphql, fileManager: ApiFileManager) {
    return app.addModule(ApiGateway, {
        "graphql-post": {
            path: "/graphql",
            method: "POST",
            function: graphql.functions.graphql.output.arn
        },
        "graphql-options": {
            path: "/graphql",
            method: "OPTIONS",
            function: graphql.functions.graphql.output.arn
        },
        "files-any": {
            path: "/files/{path+}",
            method: "ANY",
            function: fileManager.functions.download.output.arn
        },
        "private-any": {
            path: "/private/{path+}",
            method: "ANY",
            function: fileManager.functions.download.output.arn
        },
        "cms-post": {
            path: "/cms/{key+}",
            method: "POST",
            function: graphql.functions.graphql.output.arn
        },
        "cms-options": {
            path: "/cms/{key+}",
            method: "OPTIONS",
            function: graphql.functions.graphql.output.arn
        },
        "redirects-get": {
            path: "/wb/redirects",
            method: "GET",
            function: graphql.functions.graphql.output.arn
        },
        "redirects-options": {
            path: "/wb/redirects",
            method: "OPTIONS",
            function: graphql.functions.graphql.output.arn
        },
        // The OAuth authorization server (`@webiny/oauth`). The router matches the method.
        "oauth-any": {
            path: "/oauth/{path+}",
            method: "ANY",
            function: graphql.functions.graphql.output.arn
        },
        "oauth-metadata-get": {
            path: "/.well-known/oauth-authorization-server",
            method: "GET",
            function: graphql.functions.graphql.output.arn
        },
        "oauth-metadata-path-get": {
            path: "/.well-known/oauth-authorization-server/{path+}",
            method: "GET",
            function: graphql.functions.graphql.output.arn
        },
        // The MCP endpoint (`@webiny/mcp-server`) and its protected resource metadata (RFC 9728).
        "mcp-any": {
            path: "/mcp",
            method: "ANY",
            function: graphql.functions.graphql.output.arn
        },
        "mcp-protected-resource-get": {
            path: "/.well-known/oauth-protected-resource/{path+}",
            method: "GET",
            function: graphql.functions.graphql.output.arn
        },
        "files-catch-all": {
            path: "/{path+}",
            method: "ANY",
            function: fileManager.functions.download.output.arn
        }
    });
}
