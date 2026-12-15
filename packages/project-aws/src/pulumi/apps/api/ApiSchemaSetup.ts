import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import type { PulumiApp, PulumiAppModule } from "@webiny/pulumi";
import { createAppModule } from "@webiny/pulumi";
import type { PostgresOutputs, TenantStorageOutput } from "~/pulumi/apps/common/CoreOutput.js";
import { TenantStorage } from "~/pulumi/apps/extensions/TenantStorage.js";
import type { ServiceManifest } from "~/pulumi/utils/addServiceManifestTableItem.js";
import { ApiGraphql } from "./ApiGraphql.js";

/* The event `@webiny/api-composition-aws-pg` answers with the schema setup. */
export const SQL_SCHEMA_SETUP_EVENT = "WebinySqlSchemaSetup";

export const ApiSchemaSetupLambdaName = "schema-setup";

/* The CA bundle of the Lambda Node.js runtime, which has the Amazon RDS certificates. */
const LAMBDA_RDS_CA_CERTS = "/var/runtime/ca-cert.pem";

const POSTGRES_DEFAULT_PORT = 5432;

export interface PostgresLambdaEnv {
    WEBINY_PG_HOST: string;
    WEBINY_PG_WRITER_HOST: string;
    WEBINY_PG_PORT: string;
    WEBINY_PG_DATABASE: string;
    WEBINY_PG_USER: string;
    WEBINY_PG_SECRET_ARN: string;
    WEBINY_PG_SSL: string;
    NODE_EXTRA_CA_CERTS: string;
}

const POSTGRES_LAMBDA_ENV_NAMES: Array<keyof PostgresLambdaEnv> = [
    "WEBINY_PG_HOST",
    "WEBINY_PG_WRITER_HOST",
    "WEBINY_PG_PORT",
    "WEBINY_PG_DATABASE",
    "WEBINY_PG_USER",
    "WEBINY_PG_SECRET_ARN",
    "WEBINY_PG_SSL",
    "NODE_EXTRA_CA_CERTS"
];

/**
 * The env vars an API function connects to Postgres with, from the core stack's Postgres outputs.
 * The API goes through the RDS Proxy when the core has one, else to the cluster's writer; the schema
 * setup always goes to the writer (`WEBINY_PG_WRITER_HOST`). Over TLS, verified against the RDS
 * certificates of the Lambda runtime. No password: the functions read it from the secret.
 *
 * Throws when the core stack has no Postgres database, which is the case until `deploy core` runs
 * with `<Infra.AuroraPostgres />`.
 */
export const getPostgresLambdaEnv = (pg: PostgresOutputs): PostgresLambdaEnv => {
    const missing = (["pgWriterHost", "pgDatabase", "pgUser", "pgSecretArn"] as const).filter(
        name => !pg[name]
    );
    if (missing.length) {
        throw new Error(
            `The core app has no Postgres database (missing outputs: ${missing.join(", ")}). ` +
                "Deploy the core app with `<Infra.AuroraPostgres />` first: `yarn webiny deploy core`."
        );
    }

    return {
        WEBINY_PG_HOST: (pg.pgProxyHost || pg.pgWriterHost) as string,
        WEBINY_PG_WRITER_HOST: pg.pgWriterHost as string,
        WEBINY_PG_PORT: String(pg.pgPort || POSTGRES_DEFAULT_PORT),
        WEBINY_PG_DATABASE: pg.pgDatabase as string,
        WEBINY_PG_USER: pg.pgUser as string,
        WEBINY_PG_SECRET_ARN: pg.pgSecretArn as string,
        WEBINY_PG_SSL: "true",
        NODE_EXTRA_CA_CERTS: LAMBDA_RDS_CA_CERTS
    };
};

/**
 * {@link getPostgresLambdaEnv} for the core stack's output, one Pulumi output per env var, so it can
 * be spread into a function's env next to the other variables.
 */
export const getPostgresLambdaEnvFromCore = (
    core: pulumi.Output<PostgresOutputs>
): Record<keyof PostgresLambdaEnv, pulumi.Output<string>> => {
    const env = core.apply(getPostgresLambdaEnv);
    return Object.fromEntries(
        POSTGRES_LAMBDA_ENV_NAMES.map(name => [name, env.apply(values => values[name])])
    ) as Record<keyof PostgresLambdaEnv, pulumi.Output<string>>;
};

/* The env var the API reads its extra storages from (`createAwsPgTenantStorages`). */
export const TENANT_STORAGES_ENV = "WEBINY_TENANT_STORAGES";

/**
 * The value of `WEBINY_TENANT_STORAGES` for the core's `storages` output: a JSON list of
 * `{ id, label, retired, type, connection }`, where `connection` holds the storage's `WEBINY_PG_*`
 * settings, as `getPostgresLambdaEnv` builds them for the default storage's cluster. Retired storages
 * are in it: tenants already on them keep running there. External storages aren't: their provider's
 * extension adds their entries (`addTenantStorageEntries`).
 */
export const getTenantStoragesLambdaEnv = (storages: TenantStorageOutput[]): string => {
    return JSON.stringify(
        storages
            .filter(storage => TenantStorage.fromDeployed(storage).ownsCluster())
            .map(storage => {
                // The CA bundle is the process's: the functions get it once, for every storage.
                const { NODE_EXTRA_CA_CERTS, ...connection } = getPostgresLambdaEnv(storage);
                void NODE_EXTRA_CA_CERTS;
                return {
                    id: storage.id,
                    label: storage.label,
                    retired: storage.retired === true,
                    type: "postgres",
                    connection
                };
            })
    );
};

/**
 * The env an API function gets with extra storages: the core's clusters' connections (external
 * storages' providers add theirs), and, with a `<Infra.TenantStorage.AuroraPostgres>`, the RDS
 * certificates the plain Lambda functions verify every cluster with (the web function's env
 * replaces it with the bundle shipped in its code).
 */
export const getTenantStoragesLambdaEnvFromCore = (
    core: pulumi.Output<{ storages: TenantStorageOutput[] | undefined }>,
    options: { auroraStorages?: boolean } = {}
): Record<string, pulumi.Input<string>> => {
    return {
        [TENANT_STORAGES_ENV]: core.apply(({ storages }) =>
            getTenantStoragesLambdaEnv(storages ?? [])
        ),
        ...(options.auroraStorages === false ? {} : { NODE_EXTRA_CA_CERTS: LAMBDA_RDS_CA_CERTS })
    };
};

/*
 * Lets the API functions read the database passwords, and nothing else, from the secrets of the
 * deploy's clusters: the default storage's and every extra storage's.
 */
export const createPostgresSecretPolicy = (
    secretArns: string | string[]
): aws.iam.PolicyDocument => {
    return {
        Version: "2012-10-17",
        Statement: [
            {
                Sid: "PermissionForPostgresSecret",
                Effect: "Allow",
                Action: ["secretsmanager:GetSecretValue"],
                Resource: Array.isArray(secretArns) ? secretArns : [secretArns]
            }
        ]
    };
};

/* The event the deploy invokes the schema-setup function with. */
export const createSchemaSetupEvent = (serviceManifests: ServiceManifest[]) => {
    return {
        [SQL_SCHEMA_SETUP_EVENT]: {
            serviceManifests: serviceManifests.map(({ name, manifest }) => ({ name, manifest }))
        }
    };
};

/**
 * The manifests the api deploy stores: the core's (from the core stack output; the core deploys
 * before this function exists), then the api app's own. On a repeated name the api's own wins.
 *
 * Throws when the core stack has no service manifests: a core deployed before the core put them
 * in its output. Its `core` manifest would never reach the database.
 */
export const getSchemaSetupServiceManifests = (
    coreManifests: ServiceManifest[] | undefined,
    apiManifests: ServiceManifest[]
): ServiceManifest[] => {
    if (!coreManifests) {
        throw new Error(
            "The core app's stack output has no service manifests, which the api deploy stores " +
                "in the database. Deploy the core app again: `yarn webiny deploy core`."
        );
    }

    const byName = new Map<string, ServiceManifest>();
    for (const manifest of [...coreManifests, ...apiManifests]) {
        byName.set(manifest.name, manifest);
    }
    return [...byName.values()];
};

export interface ApiSchemaSetupParams {
    /*
     * The core stack's Postgres outputs, with `<Infra.AuroraPostgres />` (a Postgres default storage).
     * None with an external database: its provider's extension gives the functions their connection
     * and the API role the right to read its password.
     */
    postgres?: pulumi.Output<PostgresOutputs>;
    /*
     * The core stack's `storages`, with a `<Infra.TenantStorage.AuroraPostgres>`: the API role may
     * read their clusters' secrets. Not with only external storages, whose providers grant that.
     */
    tenantStorages?: pulumi.Output<TenantStorageOutput[] | undefined>;
    /*
     * Stored in the default storage's database by the setup, for service discovery. None on a
     * DynamoDB default storage, which keeps them in DynamoDB.
     */
    serviceManifests: pulumi.Input<ServiceManifest[]>;
    /* Changes on every deploy, so every deploy runs the setup. Replaced in tests. */
    trigger?: string;
}

export type ApiSchemaSetup = PulumiAppModule<typeof ApiSchemaSetup>;

/**
 * The API's Postgres storages, at deploy time: the default storage's cluster
 * (`<Infra.AuroraPostgres />`) and each `<Infra.TenantStorage.AuroraPostgres>`'s, or an external
 * default database.
 * - lets the API role read the database passwords from the clusters' secrets (none with only an
 *   external database, whose provider's extension grants it);
 * - adds the `schema-setup` function: the GraphQL function's bundle, role, env and VPC, with time
 *   for the setup and no route to it;
 * - invokes it on every deploy with the `WebinySqlSchemaSetup` event, which sets every cluster up,
 *   each on its own writer. A failed setup fails the deploy, so the schema is in place before the
 *   after-deploy hooks (AutoInstall) run. With RDS Proxy the setup also waits until the proxy accepts
 *   the API's connections, and fails the deploy when it doesn't within 10 minutes.
 *
 * The GraphQL function gets the `WEBINY_PG_*` env from `createApiPulumiApp`, before this module
 * copies its config.
 */
export const ApiSchemaSetup = createAppModule({
    name: "ApiSchemaSetup",
    config(app: PulumiApp, params: ApiSchemaSetupParams) {
        const graphql = app.getModule(ApiGraphql);

        const hasClusters = Boolean(params.postgres || params.tenantStorages);
        const secretPolicy = hasClusters
            ? createClusterSecretPolicy(app, graphql, params)
            : undefined;

        const baseConfig = graphql.functions.graphql.config.clone();

        const schemaSetup = app.addResource(aws.lambda.Function, {
            name: ApiSchemaSetupLambdaName,
            config: {
                ...baseConfig,
                description: "Sets the Webiny API up on Postgres. Invoked by every deploy.",
                // Lambda's maximum. Creating the tables of a new database takes longer than a request
                // may, and with RDS Proxy the setup then waits (up to 10 minutes) until the proxy
                // accepts the API's connections: a new proxy refuses them for a few minutes.
                timeout: 900,
                loggingConfig: {
                    logFormat: "JSON"
                }
            }
        });

        const invocation = app.addResource(aws.lambda.Invocation, {
            name: ApiSchemaSetupLambdaName,
            config: {
                functionName: schemaSetup.output.name,
                input: pulumi
                    .output(params.serviceManifests)
                    .apply(manifests =>
                        JSON.stringify(createSchemaSetupEvent(manifests as ServiceManifest[]))
                    ),
                triggers: {
                    deploy: params.trigger ?? new Date().toISOString()
                }
            },
            opts: {
                // The function reads the password from the secret as soon as it runs.
                dependsOn: secretPolicy ? [secretPolicy.output] : []
            }
        });

        return {
            secretPolicy,
            functions: {
                schemaSetup
            },
            invocation
        };
    }
});

/* Lets the API role read the passwords of the deploy's clusters from their secrets. */
function createClusterSecretPolicy(
    app: PulumiApp,
    graphql: PulumiAppModule<typeof ApiGraphql>,
    params: ApiSchemaSetupParams
) {
    return app.addResource(aws.iam.RolePolicy, {
        name: "api-lambda-pg-secret",
        config: {
            role: graphql.role.output.id,
            policy: pulumi
                .all([params.postgres, params.tenantStorages])
                .apply(([postgres, storages]) => {
                    const arns = [
                        ...(postgres ? [getPostgresLambdaEnv(postgres).WEBINY_PG_SECRET_ARN] : []),
                        ...(storages ?? [])
                            .filter(storage => TenantStorage.fromDeployed(storage).ownsCluster())
                            .map(storage => {
                                return getPostgresLambdaEnv(storage).WEBINY_PG_SECRET_ARN;
                            })
                    ];
                    return JSON.stringify(createPostgresSecretPolicy(arns));
                })
        }
    });
}
