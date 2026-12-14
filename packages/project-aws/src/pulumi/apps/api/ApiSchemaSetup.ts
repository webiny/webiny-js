import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";
import type { PulumiApp, PulumiAppModule } from "@webiny/pulumi";
import { createAppModule } from "@webiny/pulumi";
import type { PostgresOutputs, TenantStorageOutput } from "~/pulumi/apps/common/CoreOutput.js";
import { SupabaseDatabaseConfig } from "~/pulumi/apps/extensions/SupabaseDatabaseConfig.js";
import type { ServiceManifest } from "~/pulumi/utils/addServiceManifestTableItem.js";
import { WEB_FUNCTION_RDS_CA_CERTS } from "~/extensions/Postgres/rdsCaBundle.js";
import { createLambdaRole } from "~/pulumi/apps/lambdaUtils.js";
import { ApiGraphql } from "./ApiGraphql.js";
import { ApiSupabaseSecrets } from "./ApiSupabaseSecrets.js";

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

/**
 * Env only the API's web function gets, on top of the `graphql` Lambda's (and over it), with
 * `<Infra.AuroraPostgres />`, `<Infra.Supabase />` or a `<Infra.TenantStorage.AuroraPostgres>`.
 * Nothing without Postgres.
 *
 * - `WEBINY_PG_POOL_MAX`: its pool size, for each Postgres storage. One web function environment
 *   serves several requests at once, so it needs more than the 1 connection the plain Lambda
 *   functions keep.
 * - `NODE_EXTRA_CA_CERTS`, on Aurora: the RDS CA bundle shipped in its code. Its runtime has no
 *   `/var/runtime/ca-cert.pem`, the bundle the plain Lambda functions verify the database with. On
 *   Supabase every function already verifies the pooler with the CA in its own code.
 */
export const getPostgresWebFunctionEnv = (
    postgres: { poolSize: number } | undefined
): Record<string, string> => {
    if (!postgres) {
        return {};
    }
    if (postgres instanceof SupabaseDatabaseConfig) {
        return { WEBINY_PG_POOL_MAX: String(postgres.poolSize) };
    }
    return {
        WEBINY_PG_POOL_MAX: String(postgres.poolSize),
        NODE_EXTRA_CA_CERTS: WEB_FUNCTION_RDS_CA_CERTS
    };
};

/* The env var the API reads its extra storages from (`createAwsPgTenantStorages`). */
export const TENANT_STORAGES_ENV = "WEBINY_TENANT_STORAGES";

/**
 * The value of `WEBINY_TENANT_STORAGES` for the core's `storages` output: a JSON list of
 * `{ id, label, retired, type, connection }`, where `connection` holds the storage's `WEBINY_PG_*`
 * settings, as `getPostgresLambdaEnv` builds them for the default storage's cluster. Retired storages
 * are in it: tenants already on them keep running there.
 */
export const getTenantStoragesLambdaEnv = (storages: TenantStorageOutput[]): string => {
    return JSON.stringify(
        storages.map(storage => {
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
 * The env an API function gets with a `<Infra.TenantStorage.AuroraPostgres>`: the storages'
 * connections, and the RDS certificates the plain Lambda functions verify every cluster with (the
 * web function's env replaces it with the bundle shipped in its code).
 */
export const getTenantStoragesLambdaEnvFromCore = (
    core: pulumi.Output<{ storages: TenantStorageOutput[] | undefined }>
) => {
    return {
        [TENANT_STORAGES_ENV]: core.apply(({ storages }) =>
            getTenantStoragesLambdaEnv(storages ?? [])
        ),
        NODE_EXTRA_CA_CERTS: LAMBDA_RDS_CA_CERTS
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
    /* The core stack's Postgres outputs, with `<Infra.AuroraPostgres />` (a Postgres default storage). */
    postgres?: pulumi.Output<PostgresOutputs>;
    /* The Supabase database's settings, with `<Infra.Supabase />` (a Postgres default storage). */
    supabase?: SupabaseDatabaseConfig;
    /* The core stack's `storages`, with a `<Infra.TenantStorage.AuroraPostgres>`. */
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
 * (`<Infra.AuroraPostgres />`) or Supabase database (`<Infra.Supabase />`), and each
 * `<Infra.TenantStorage.AuroraPostgres>`'s.
 * - lets the API role read the database passwords from the clusters' secrets (on Supabase: only
 *   the API's);
 * - adds the `schema-setup` function: the GraphQL function's bundle, role, env and VPC, with time
 *   for the setup and no route to it. On Supabase it gets a role of its own instead, with the
 *   GraphQL function's policy and both secrets: only the setup may read the migrator's password,
 *   the role that owns the schema;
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
        // On Supabase, the secrets `createApiPulumiApp` created with the roles' passwords.
        const supabaseSecrets = params.supabase ? app.getModule(ApiSupabaseSecrets) : undefined;

        const secretPolicy = app.addResource(aws.iam.RolePolicy, {
            name: "api-lambda-pg-secret",
            config: {
                role: graphql.role.output.id,
                policy: pulumi
                    .all([
                        params.postgres,
                        params.tenantStorages,
                        supabaseSecrets?.app.secret.output.arn
                    ])
                    .apply(([postgres, storages, supabaseAppSecretArn]) => {
                        const arns = [
                            ...(postgres
                                ? [getPostgresLambdaEnv(postgres).WEBINY_PG_SECRET_ARN]
                                : []),
                            // The migrator's secret only goes to the schema setup's own role.
                            ...(supabaseAppSecretArn ? [supabaseAppSecretArn] : []),
                            ...(storages ?? []).map(storage => {
                                return getPostgresLambdaEnv(storage).WEBINY_PG_SECRET_ARN;
                            })
                        ];
                        return JSON.stringify(createPostgresSecretPolicy(arns));
                    })
            }
        });

        const supabaseSetup = supabaseSecrets
            ? createSupabaseSchemaSetupRole(app, supabaseSecrets, graphql)
            : undefined;

        const baseConfig = graphql.functions.graphql.config.clone();
        // On Supabase, the setup's own connection settings, which no other function gets.
        const environment =
            params.supabase && supabaseSecrets
                ? pulumi
                      .all([baseConfig.environment, supabaseSecrets.migrator.secret.output.arn])
                      .apply(([environment, migratorSecretArn]) => ({
                          ...environment,
                          variables: {
                              ...environment?.variables,
                              ...params.supabase!.toSchemaSetupEnv(migratorSecretArn)
                          }
                      }))
                : baseConfig.environment;

        const schemaSetup = app.addResource(aws.lambda.Function, {
            name: ApiSchemaSetupLambdaName,
            config: {
                ...baseConfig,
                ...(supabaseSetup ? { role: supabaseSetup.role.output.arn } : {}),
                environment,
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
                dependsOn: [
                    secretPolicy.output,
                    ...(supabaseSetup ? [supabaseSetup.policy.output] : []),
                    // On Supabase, the passwords must be in the secrets before the setup reads them.
                    ...(supabaseSecrets
                        ? [supabaseSecrets.app.version.output, supabaseSecrets.migrator.version.output]
                        : [])
                ]
            }
        });

        return {
            secretPolicy,
            schemaSetupRole: supabaseSetup?.role,
            functions: {
                schemaSetup
            },
            invocation
        };
    }
});

/**
 * The schema setup's own role on `<Infra.Supabase />`: the GraphQL function's policy, as the API role
 * has, and both secrets. The migrator owns the `webiny` schema and may change it; the API role, which
 * every other API function shares, only gets the app role's secret.
 */
function createSupabaseSchemaSetupRole(
    app: PulumiApp,
    secrets: ApiSupabaseSecrets,
    graphql: PulumiAppModule<typeof ApiGraphql>
) {
    const role = createLambdaRole(app, {
        name: "api-schema-setup-role",
        policy: graphql.policy.output
    });

    const policy = app.addResource(aws.iam.RolePolicy, {
        name: "api-schema-setup-pg-secret",
        config: {
            role: role.output.id,
            policy: pulumi
                .all([secrets.app.secret.output.arn, secrets.migrator.secret.output.arn])
                .apply(arns => JSON.stringify(createPostgresSecretPolicy(arns)))
        }
    });

    return { role, policy };
}
