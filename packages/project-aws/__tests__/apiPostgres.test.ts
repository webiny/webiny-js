import React from "react";
import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import type { PulumiAppModuleDefinition } from "@webiny/pulumi";
import {
    ApiSchemaSetup,
    createPostgresSecretPolicy,
    createSchemaSetupEvent,
    getPostgresLambdaEnv,
    getPostgresLambdaEnvFromCore,
    getSchemaSetupServiceManifests
} from "~/pulumi/apps/api/ApiSchemaSetup.js";
import { ApiTenantStoragesSecret } from "~/pulumi/apps/api/ApiTenantStoragesSecret.js";
import { ApiGraphql } from "~/pulumi/apps/api/ApiGraphql.js";
import { ApiGraphqlWeb } from "~/pulumi/apps/api/ApiGraphqlWeb.js";
import { PostgresDatabaseConfig } from "~/pulumi/apps/extensions/PostgresDatabaseConfig.js";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { ApiGraphqlStream } from "~/pulumi/apps/api/ApiGraphqlStream.js";
import { ApiFileManager } from "~/pulumi/apps/api/ApiFileManager.js";
import { ApiBackgroundTask } from "~/pulumi/apps/api/ApiBackgroundTask.js";
import { createApiServiceManifests } from "~/pulumi/apps/api/apiServiceManifests.js";
import {
    CoreOutput,
    type PostgresOutputs,
    type TenantStorageOutput
} from "~/pulumi/apps/common/CoreOutput.js";
import { VpcConfig } from "~/pulumi/apps/common/VpcConfig.js";
import { sealEnvVariables } from "~/pulumi/utils/lambdaEnvVariables.js";
import { AuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { renderAwsConfig, toProjectConfig, useHostingType } from "./renderAwsConfig.js";

/* Resolves a Pulumi output (or a plain value) outside of a deployment. */
const resolve = <T>(value: pulumi.Input<T>): Promise<T> => {
    return new Promise(done => pulumi.output(value).apply(done as (value: unknown) => void));
};

const WRITER_ONLY: PostgresOutputs = {
    pgWriterHost: "pg.cluster-abc.eu-central-1.rds.amazonaws.com",
    pgReaderHost: "pg.cluster-ro-abc.eu-central-1.rds.amazonaws.com",
    pgProxyHost: undefined,
    pgPort: 5432,
    pgDatabase: "webiny",
    pgUser: "webiny",
    pgSecretArn: "arn:aws:secretsmanager:eu-central-1:123456789012:secret:pg-db-AbCdEf"
};

const WITH_PROXY: PostgresOutputs = {
    ...WRITER_ONLY,
    pgProxyHost: "pg-proxy.proxy-abc.eu-central-1.rds.amazonaws.com"
};

const NO_POSTGRES: PostgresOutputs = {
    pgWriterHost: undefined,
    pgReaderHost: undefined,
    pgProxyHost: undefined,
    pgPort: undefined,
    pgDatabase: undefined,
    pgUser: undefined,
    pgSecretArn: undefined
};

const FUNCTION_VPC_CONFIG = {
    subnetIds: ["subnet-private-1", "subnet-private-2"],
    securityGroupIds: ["sg-default"]
};

interface RecordedResource {
    type: unknown;
    name: string;
    config: Record<string, any>;
    opts: Record<string, any>;
    output: Record<string, any>;
}

/*
 * A resource's outputs: what it was configured with (fm-download reads the GraphQL function's
 * deployed env), else a string naming the resource and the output, e.g. `graphql.arn`. The same
 * output object on every read, as a real resource's.
 */
const createFakeOutput = (name: string, config: Record<string, any>) => {
    const outputs = new Map<string, pulumi.Output<unknown>>();
    return new Proxy({} as Record<string, pulumi.Output<any>>, {
        get: (_, prop: string | symbol) => {
            if (typeof prop === "symbol") {
                return undefined;
            }
            if (!outputs.has(prop)) {
                let value: unknown = `${name}.${prop}`;
                if (prop in config) {
                    value = config[prop];
                } else if (prop === "functionUrl") {
                    // The stream module reads a hostname off its function URL.
                    value = `https://${name}.lambda-url.aws/`;
                }
                outputs.set(prop, pulumi.output(value));
            }
            return outputs.get(prop);
        }
    });
};

/*
 * A stand-in for the api Pulumi app that records what it is asked to create.
 */
const createFakeApi = (postgres: PostgresOutputs, storages: TenantStorageOutput[] = []) => {
    const resources: RecordedResource[] = [];
    const modules = new Map<unknown, unknown>();

    const core = pulumi.output({
        ...postgres,
        eventBusName: "event-bus",
        eventBusArn: "event-bus-arn",
        fileManagerBucketId: "fm-bucket",
        // Every `<Infra.Core.TenantStorage.AuroraPostgres>`, as `AddTenantStorages` puts it in the
        // output.
        storages,
        // As the core deploy puts it in its output with `<Infra.Core.AuroraPostgres />`.
        serviceManifests: [
            { name: "core", manifest: { eventBus: { arn: "event-bus-arn", name: "event-bus" } } }
        ]
    });

    modules.set(CoreOutput, core);
    modules.set(VpcConfig, {
        functionVpcConfig: pulumi.output(FUNCTION_VPC_CONFIG),
        enabled: pulumi.output(true)
    });

    const app = {
        env: { name: "dev", isProduction: false },
        paths: { workspace: "/project/.webiny/workspaces/apps/api" },
        addResource(
            type: unknown,
            resource: Omit<RecordedResource, "type" | "output" | "opts"> & {
                opts?: Record<string, any>;
            }
        ) {
            const recorded: RecordedResource = {
                type,
                name: resource.name,
                // `config.clone()`, as on a real resource; not one of the config's own keys.
                config: Object.defineProperty(resource.config, "clone", {
                    value: () => ({ ...resource.config }),
                    enumerable: false
                }),
                opts: resource.opts || {},
                output: createFakeOutput(resource.name, resource.config)
            };
            resources.push(recorded);
            return recorded;
        },
        // Handlers (the AWS account id, the region) aren't run here.
        addHandler() {
            return pulumi.output("handler");
        },
        addModule(def: PulumiAppModuleDefinition<unknown, unknown>, config?: unknown) {
            const created = def.run(app as never, config);
            modules.set(def, created);
            return created;
        },
        getModule(def: unknown) {
            if (!modules.has(def)) {
                throw new Error(`No module ${String((def as { name?: string }).name)}.`);
            }
            return modules.get(def);
        }
    };

    const functions = () => resources.filter(resource => resource.type === aws.lambda.Function);
    const one = (type: unknown, name: string) => {
        const resource = resources.find(item => item.type === type && item.name === name);
        expect(resource, `${name} is created`).toBeDefined();
        return resource!;
    };

    return { app, core, resources, functions, one };
};

/* The api app's modules, in the order `createApiPulumiApp` adds them. */
const addApiModules = (fake: ReturnType<typeof createFakeApi>) => {
    const { app, core } = fake;
    // `createApiPulumiApp` gives both functions of the bundle the same env.
    const graphqlEnv = { DB_TABLE: "table", ...getPostgresLambdaEnvFromCore(core) };
    const graphql = app.addModule(ApiGraphql as never, { env: graphqlEnv }) as ApiGraphql;
    app.addModule(ApiGraphqlStream as never, { env: graphqlEnv });
    app.addModule(ApiFileManager as never, { env: {} });
    const backgroundTask = app.addModule(ApiBackgroundTask as never) as ApiBackgroundTask;
    const serviceManifests = createApiServiceManifests({
        cloudfront: fake.app.addResource(aws.cloudfront.Distribution, {
            name: "api-cloudfront",
            // No custom domain: the API is on the CloudFront domain.
            config: { aliases: [] }
        }) as never,
        graphql,
        backgroundTask,
        scheduler: {
            invokeRole: fake.app.addResource(aws.iam.Role, {
                name: "scheduler-invoke-role",
                config: {}
            }) as never
        }
    });
    const schemaSetup = app.addModule(ApiSchemaSetup as never, {
        postgres: core,
        // As `createApiPulumiApp` passes them: the core's, from its stack output, then the api's
        // own, an output as `withServiceManifest` gives it once every manifest is added.
        serviceManifests: pulumi
            .all([core.serviceManifests, pulumi.output(serviceManifests)])
            .apply(([coreManifests, apiManifests]) =>
                getSchemaSetupServiceManifests(coreManifests, apiManifests)
            ),
        trigger: "deploy-1"
    }) as ApiSchemaSetup;
    return { graphql, schemaSetup, serviceManifests };
};

describe("the API functions' Postgres env", () => {
    it("connects to the cluster's writer when the core has no RDS Proxy", () => {
        expect(getPostgresLambdaEnv(WRITER_ONLY)).toEqual({
            WEBINY_PG_HOST: WRITER_ONLY.pgWriterHost,
            WEBINY_PG_WRITER_HOST: WRITER_ONLY.pgWriterHost,
            WEBINY_PG_PORT: "5432",
            WEBINY_PG_DATABASE: "webiny",
            WEBINY_PG_USER: "webiny",
            WEBINY_PG_SECRET_ARN: WRITER_ONLY.pgSecretArn,
            WEBINY_PG_SSL: "true",
            NODE_EXTRA_CA_CERTS: "/var/runtime/ca-cert.pem"
        });
    });

    it("connects through the RDS Proxy when the core has one, and keeps the writer for the schema setup", () => {
        const env = getPostgresLambdaEnv(WITH_PROXY);
        expect(env.WEBINY_PG_HOST).toBe(WITH_PROXY.pgProxyHost);
        expect(env.WEBINY_PG_WRITER_HOST).toBe(WITH_PROXY.pgWriterHost);
    });

    it("carries no password", () => {
        const env = getPostgresLambdaEnv(WITH_PROXY);
        expect(Object.keys(env).some(name => /PASSWORD|CONNECTION_STRING/.test(name))).toBe(false);
    });

    it("refuses a core stack without a Postgres database, and says to deploy the core", () => {
        expect(() => getPostgresLambdaEnv(NO_POSTGRES)).toThrow(/yarn webiny deploy core/);
    });

    it("gives one output per env var from the core stack's output", async () => {
        const env = getPostgresLambdaEnvFromCore(pulumi.output(WITH_PROXY));
        const values = Object.fromEntries(
            await Promise.all(
                Object.entries(env).map(async ([name, value]) => [name, await resolve(value)])
            )
        );
        expect(values).toEqual(getPostgresLambdaEnv(WITH_PROXY));
    });
});

describe("the API role's Postgres permission", () => {
    it("allows reading only the core's secret", () => {
        expect(createPostgresSecretPolicy(WRITER_ONLY.pgSecretArn!)).toEqual({
            Version: "2012-10-17",
            Statement: [
                {
                    Sid: "PermissionForPostgresSecret",
                    Effect: "Allow",
                    Action: ["secretsmanager:GetSecretValue"],
                    Resource: [WRITER_ONLY.pgSecretArn]
                }
            ]
        });
    });
});

describe("the schema setup on deploy", () => {
    beforeAll(() => {
        sealEnvVariables();
        // The background-task and fm-download functions add the region's `sharp` layer.
        process.env.AWS_REGION = process.env.AWS_REGION || "eu-central-1";
    });

    it("puts the service manifests in the WebinySqlSchemaSetup event", () => {
        expect(
            createSchemaSetupEvent([
                { name: "api", manifest: { url: "https://d1.cloudfront.net" } },
                { name: "scheduler", manifest: { lambdaArn: "arn:graphql" } }
            ])
        ).toEqual({
            WebinySqlSchemaSetup: {
                serviceManifests: [
                    { name: "api", manifest: { url: "https://d1.cloudfront.net" } },
                    { name: "scheduler", manifest: { lambdaArn: "arn:graphql" } }
                ]
            }
        });
    });

    it("lets the API role read the secret", async () => {
        const fake = createFakeApi(WITH_PROXY);
        const { graphql } = addApiModules(fake);

        const policy = fake.one(aws.iam.RolePolicy, "api-lambda-pg-secret");
        expect(policy.config.role).toBe(graphql.role.output.id);
        expect(JSON.parse(await resolve(policy.config.policy as pulumi.Output<string>))).toEqual(
            createPostgresSecretPolicy(WITH_PROXY.pgSecretArn!)
        );
    });

    it("adds a schema-setup function off the GraphQL function's bundle, role and env, with no route", async () => {
        const fake = createFakeApi(WRITER_ONLY);
        addApiModules(fake);

        const graphql = fake.one(aws.lambda.Function, "graphql");
        const schemaSetup = fake.one(aws.lambda.Function, "schema-setup");

        expect(schemaSetup.config.handler).toBe("handler.handler");
        expect(schemaSetup.config.code).toBe(graphql.config.code);
        expect(schemaSetup.config.role).toBe(graphql.config.role);
        expect(schemaSetup.config.environment).toBe(graphql.config.environment);
        // Lambda's maximum: the setup can wait up to 10 minutes for a new RDS Proxy.
        expect(schemaSetup.config.timeout).toBe(900);

        const env = (await resolve(graphql.config.environment.variables)) as Record<string, string>;
        expect(env).toMatchObject(getPostgresLambdaEnv(WRITER_ONLY));

        // Nothing routes to it: no permission names it, and no gateway or URL exists here.
        const routed = fake.resources.filter(
            resource =>
                resource.type === aws.lambda.Permission || resource.type === aws.lambda.FunctionUrl
        );
        for (const resource of routed) {
            expect(resource.config.function).not.toBe(schemaSetup.output.arn);
            expect(resource.config.functionName).not.toBe(schemaSetup.output.name);
        }
    });

    it("invokes the schema-setup function with the core, api and scheduler manifests, on every deploy, after the secret permission", async () => {
        const fake = createFakeApi(WRITER_ONLY);
        const { schemaSetup, serviceManifests } = addApiModules(fake);

        const invocation = fake.one(aws.lambda.Invocation, "schema-setup");
        expect(invocation.config.functionName).toBe(schemaSetup.functions.schemaSetup.output.name);
        expect(invocation.config.triggers).toEqual({ deploy: "deploy-1" });
        expect(schemaSetup.secretPolicy).toBeDefined();
        expect(invocation.opts.dependsOn).toEqual([schemaSetup.secretPolicy?.output]);

        const input = JSON.parse(await resolve(invocation.config.input as pulumi.Output<string>));
        expect(input).toEqual({
            WebinySqlSchemaSetup: {
                serviceManifests: [
                    {
                        name: "core",
                        manifest: { eventBus: { arn: "event-bus-arn", name: "event-bus" } }
                    },
                    {
                        name: "api",
                        manifest: {
                            url: "https://api-cloudfront.domainName",
                            bgTaskSfn: "background-task-sfn.arn",
                            cloudfront: {
                                distributionId: "api-cloudfront.id",
                                domain: "https://api-cloudfront.domainName"
                            }
                        }
                    },
                    {
                        name: "scheduler",
                        manifest: {
                            lambdaArn: "graphql.arn",
                            roleArn: "scheduler-invoke-role.arn"
                        }
                    }
                ]
            }
        });
        expect(serviceManifests.map(item => item.name)).toEqual(["api", "scheduler"]);
    });

    it("triggers the invocation with the deploy's time by default, so every deploy runs the setup", () => {
        vi.useFakeTimers();
        try {
            const triggerAt = (time: string) => {
                vi.setSystemTime(new Date(time));
                const fake = createFakeApi(WRITER_ONLY);
                fake.app.addModule(ApiGraphql as never, { env: {} });
                fake.app.addModule(ApiSchemaSetup as never, {
                    postgres: fake.core,
                    serviceManifests: []
                });
                return fake.one(aws.lambda.Invocation, "schema-setup").config.triggers;
            };
            expect(triggerAt("2026-11-13T10:00:00.000Z")).toEqual({
                deploy: "2026-11-13T10:00:00.000Z"
            });
            expect(triggerAt("2026-11-13T10:05:00.000Z")).toEqual({
                deploy: "2026-11-13T10:05:00.000Z"
            });
        } finally {
            vi.useRealTimers();
        }
    });

    it("puts every API function in the VPC, the schema-setup function included", async () => {
        const fake = createFakeApi(WRITER_ONLY);
        addApiModules(fake);

        const names = fake.functions().map(fn => fn.name);
        expect(names.sort()).toEqual(
            ["background-task", "fm-download", "graphql", "graphql-stream", "schema-setup"].sort()
        );
        for (const fn of fake.functions()) {
            expect(await resolve(fn.config.vpcConfig), fn.name).toEqual(FUNCTION_VPC_CONFIG);
        }
    });

    it("gives every API function the Postgres env", async () => {
        const fake = createFakeApi(WITH_PROXY);
        addApiModules(fake);

        expect(fake.functions()).toHaveLength(5);
        for (const fn of fake.functions()) {
            const env = (await resolve(fn.config.environment.variables)) as Record<string, string>;
            expect(env, fn.name).toMatchObject(getPostgresLambdaEnv(WITH_PROXY));
        }
    });
});

/*
 * Two `<Infra.Core.TenantStorage.AuroraPostgres>` clusters, as the core stack's `storages` output
 * has them.
 */
const STORAGES: TenantStorageOutput[] = [
    {
        id: "pg-eu",
        label: "Postgres EU",
        retired: false,
        pgWriterHost: "storage-pg-eu.cluster-abc.eu-central-1.rds.amazonaws.com",
        pgReaderHost: "storage-pg-eu.cluster-ro-abc.eu-central-1.rds.amazonaws.com",
        pgProxyHost: "storage-pg-eu-proxy.proxy-abc.eu-central-1.rds.amazonaws.com",
        pgPort: 5432,
        pgDatabase: "webiny",
        pgUser: "webiny",
        pgSecretArn: "arn:aws:secretsmanager:eu-central-1:123456789012:secret:storage-pg-eu-pg-db"
    },
    {
        id: "pg-old",
        label: "Postgres old",
        retired: true,
        pgWriterHost: "storage-pg-old.cluster-abc.eu-central-1.rds.amazonaws.com",
        pgReaderHost: "storage-pg-old.cluster-ro-abc.eu-central-1.rds.amazonaws.com",
        pgProxyHost: undefined,
        pgPort: 5432,
        pgDatabase: "webiny",
        pgUser: "webiny",
        pgSecretArn: "arn:aws:secretsmanager:eu-central-1:123456789012:secret:storage-pg-old-pg-db"
    }
];

describe("the API with <Infra.Core.TenantStorage.AuroraPostgres>", () => {
    beforeAll(() => {
        sealEnvVariables();
        process.env.AWS_REGION = process.env.AWS_REGION || "eu-central-1";
    });

    /* The api app's modules on a DynamoDB default storage, as `createApiPulumiApp` adds them. */
    const addDynamoDbApiModules = (fake: ReturnType<typeof createFakeApi>) => {
        const tenantStoragesSecret = fake.app.addModule(
            ApiTenantStoragesSecret as never
        ) as ApiTenantStoragesSecret;
        const graphqlEnv = { DB_TABLE: "table", ...tenantStoragesSecret.env };
        fake.app.addModule(ApiGraphql as never, { env: graphqlEnv });
        fake.app.addModule(ApiGraphqlStream as never, { env: graphqlEnv });
        fake.app.addModule(ApiFileManager as never, { env: {} });
        fake.app.addModule(ApiBackgroundTask as never);
        return fake.app.addModule(ApiSchemaSetup as never, {
            tenantStorages: fake.core.apply(core => core.storages),
            tenantStoragesSecret,
            serviceManifests: [],
            trigger: "deploy-1"
        }) as ApiSchemaSetup;
    };

    it("keeps each storage's connection in the secret, retired ones included, and no password", async () => {
        const fake = createFakeApi(NO_POSTGRES, STORAGES);
        addDynamoDbApiModules(fake);
        const version = fake.one(aws.secretsmanager.SecretVersion, "tenant-storages");
        const value = JSON.parse(await resolve(version.config.secretString));

        expect(value).toEqual([
            {
                id: "pg-eu",
                label: "Postgres EU",
                retired: false,
                type: "postgres",
                connection: {
                    // Through its RDS Proxy; the schema setup goes to the writer.
                    WEBINY_PG_HOST: STORAGES[0].pgProxyHost,
                    WEBINY_PG_WRITER_HOST: STORAGES[0].pgWriterHost,
                    WEBINY_PG_PORT: "5432",
                    WEBINY_PG_DATABASE: "webiny",
                    WEBINY_PG_USER: "webiny",
                    WEBINY_PG_SECRET_ARN: STORAGES[0].pgSecretArn,
                    WEBINY_PG_SSL: "true"
                }
            },
            {
                id: "pg-old",
                label: "Postgres old",
                retired: true,
                type: "postgres",
                connection: expect.objectContaining({
                    WEBINY_PG_HOST: STORAGES[1].pgWriterHost,
                    WEBINY_PG_SECRET_ARN: STORAGES[1].pgSecretArn
                })
            }
        ]);
        expect(JSON.stringify(value)).not.toMatch(/PASSWORD|CONNECTION_STRING/);
    });

    it("gives every API function the secret's ARN and version instead of the storages, on a DynamoDB default", async () => {
        const fake = createFakeApi(NO_POSTGRES, STORAGES);
        addDynamoDbApiModules(fake);

        expect(fake.functions()).toHaveLength(5);
        for (const fn of fake.functions()) {
            const env = (await resolve(fn.config.environment.variables)) as Record<string, string>;
            expect(env, fn.name).toMatchObject({
                WEBINY_TENANT_STORAGES_SECRET_ARN: "tenant-storages.arn",
                WEBINY_TENANT_STORAGES_SECRET_VERSION: "tenant-storages.versionId"
            });
            expect(env.WEBINY_TENANT_STORAGES, fn.name).toBeUndefined();
            // The default storage is DynamoDB: no Postgres of its own.
            expect(env.WEBINY_PG_HOST, fn.name).toBeUndefined();
        }
    });

    it("gives a changed list a version of its own, so the functions are updated with it", () => {
        const fake = createFakeApi(NO_POSTGRES, STORAGES);
        addDynamoDbApiModules(fake);
        const version = fake.one(aws.secretsmanager.SecretVersion, "tenant-storages");
        expect(version.opts.replaceOnChanges).toEqual(["secretString"]);
    });

    it("lets the API role read every storage's secret, and the default cluster's", async () => {
        const fake = createFakeApi(NO_POSTGRES, STORAGES);
        addDynamoDbApiModules(fake);
        const policy = fake.one(aws.iam.RolePolicy, "api-lambda-pg-secret");
        expect(JSON.parse(await resolve(policy.config.policy as pulumi.Output<string>))).toEqual(
            createPostgresSecretPolicy([
                STORAGES[0].pgSecretArn!,
                STORAGES[1].pgSecretArn!,
                "tenant-storages.arn"
            ])
        );

        const withDefault = createFakeApi(WRITER_ONLY, STORAGES);
        withDefault.app.addModule(ApiGraphql as never, { env: {} });
        withDefault.app.addModule(ApiSchemaSetup as never, {
            postgres: withDefault.core,
            tenantStorages: withDefault.core.apply(core => core.storages),
            serviceManifests: []
        });
        const both = withDefault.one(aws.iam.RolePolicy, "api-lambda-pg-secret");
        expect(JSON.parse(await resolve(both.config.policy as pulumi.Output<string>))).toEqual(
            createPostgresSecretPolicy([
                WRITER_ONLY.pgSecretArn!,
                STORAGES[0].pgSecretArn!,
                STORAGES[1].pgSecretArn!
            ])
        );
    });

    it("invokes the schema setup on every deploy with no manifests: DynamoDB keeps them", async () => {
        const fake = createFakeApi(NO_POSTGRES, STORAGES);
        const schemaSetup = addDynamoDbApiModules(fake);

        const invocation = fake.one(aws.lambda.Invocation, "schema-setup");
        expect(invocation.config.functionName).toBe(schemaSetup.functions.schemaSetup.output.name);
        expect(invocation.config.triggers).toEqual({ deploy: "deploy-1" });
        expect(JSON.parse(await resolve(invocation.config.input as pulumi.Output<string>))).toEqual(
            { WebinySqlSchemaSetup: { serviceManifests: [] } }
        );
        // Once the list is stored, and the setup may read it.
        expect(invocation.opts.dependsOn).toEqual([
            fake.one(aws.iam.RolePolicy, "api-lambda-pg-secret").output,
            fake.one(aws.secretsmanager.SecretVersion, "tenant-storages").output
        ]);
    });
});

/* A project config with the Aurora cluster with these params, or without it for `undefined`. */
const createProjectConfig = (postgresParams: Record<string, unknown> | undefined) => {
    return {
        extensionsByType: () => (postgresParams ? [{ params: postgresParams }] : [])
    } as unknown as IProjectConfigModel;
};

/*
 * The api app's functions with the web function on, as `createApiPulumiApp` adds them for the given
 * project config: the Postgres env and the schema setup only with `<Infra.Core.AuroraPostgres />`.
 */
const addApiModulesWithWebFunction = (
    fake: ReturnType<typeof createFakeApi>,
    projectConfig: IProjectConfigModel
) => {
    const { app, core } = fake;
    const postgresConfig = PostgresDatabaseConfig.fromExtension(projectConfig);
    const graphqlEnv = {
        DB_TABLE: "table",
        ...(postgresConfig ? getPostgresLambdaEnvFromCore(core) : {})
    };
    app.addModule(ApiGraphql as never, { env: graphqlEnv });
    app.addModule(ApiGraphqlStream as never, { env: graphqlEnv });
    app.addModule(ApiGraphqlWeb as never, {
        namePrefix: "",
        vpc: null,
        env: PostgresDatabaseConfig.webFunctionEnv(postgresConfig)
    });
    app.addModule(ApiFileManager as never, { env: {}, functionUrl: true });
    app.addModule(ApiBackgroundTask as never);
    if (postgresConfig) {
        app.addModule(ApiSchemaSetup as never, {
            postgres: core,
            serviceManifests: [],
            trigger: "deploy-1"
        });
    }
};

/* Every function's env by name: the plain Lambda functions' and the web function's. */
const getFunctionEnvs = async (fake: ReturnType<typeof createFakeApi>) => {
    const envs: Record<string, Record<string, string>> = {};
    for (const fn of fake.functions()) {
        envs[fn.name] = (await resolve(fn.config.environment.variables)) as Record<string, string>;
    }
    const revision = fake.one(aws.lambdaweb.FunctionRevision, "graphql-web-revision");
    envs["graphql-web"] = (await resolve(
        revision.config.serviceConfig.environmentVariables
    )) as Record<string, string>;
    return envs;
};

const PLAIN_LAMBDAS = ["background-task", "fm-download", "graphql", "graphql-stream"];

describe("the web function's NODE_OPTIONS", () => {
    beforeAll(() => {
        sealEnvVariables();
        process.env.AWS_REGION = process.env.AWS_REGION || "eu-central-1";
    });

    const getWebFunctionNodeOptions = async (webFunctionEnv: Record<string, string>) => {
        const fake = createFakeApi(NO_POSTGRES);
        fake.app.addModule(ApiGraphql as never, { env: { NODE_OPTIONS: "--enable-source-maps" } });
        fake.app.addModule(ApiGraphqlWeb as never, {
            namePrefix: "",
            vpc: null,
            env: webFunctionEnv
        });
        const envs = await getFunctionEnvs(fake);
        return envs["graphql-web"].NODE_OPTIONS;
    };

    it("are the graphql Lambda's, with the web function's heap limit", async () => {
        await expect(getWebFunctionNodeOptions({})).resolves.toBe(
            "--enable-source-maps --max-old-space-size=1536"
        );
    });

    it("are the web function's own when its env sets them, with the heap limit", async () => {
        await expect(getWebFunctionNodeOptions({ NODE_OPTIONS: "--trace-warnings" })).resolves.toBe(
            "--trace-warnings --max-old-space-size=1536"
        );
    });
});

describe("the web function's Postgres pool size", () => {
    let restoreHostingType: () => void;

    beforeAll(() => {
        sealEnvVariables();
        process.env.AWS_REGION = process.env.AWS_REGION || "eu-central-1";
        restoreHostingType = useHostingType("aws");
    });

    afterAll(() => {
        restoreHostingType();
    });

    /* The project config of a `webiny.config.tsx` with `<Infra.Core.AuroraPostgres />`. */
    const withAuroraPostgres = async () =>
        toProjectConfig(await renderAwsConfig(React.createElement(AuroraPostgres)));

    it("is 16 by default with <Infra.Core.AuroraPostgres />, the requests one environment serves", async () => {
        const fake = createFakeApi(WITH_PROXY);
        addApiModulesWithWebFunction(fake, await withAuroraPostgres());

        const envs = await getFunctionEnvs(fake);
        expect(envs["graphql-web"].WEBINY_PG_POOL_MAX).toBe("16");
        // Still the database the graphql Lambda connects to.
        const { NODE_EXTRA_CA_CERTS: _, ...database } = getPostgresLambdaEnv(WITH_PROXY);
        expect(envs["graphql-web"]).toMatchObject(database);
    });

    it("is the cluster's `poolSize` when it has one", async () => {
        const fake = createFakeApi(WITH_PROXY);
        addApiModulesWithWebFunction(fake, createProjectConfig({ poolSize: 20 }));

        const envs = await getFunctionEnvs(fake);
        expect(envs["graphql-web"].WEBINY_PG_POOL_MAX).toBe("20");
    });

    it("leaves the plain Lambda functions at their default pool of 1", async () => {
        const fake = createFakeApi(WITH_PROXY);
        addApiModulesWithWebFunction(fake, await withAuroraPostgres());

        const envs = await getFunctionEnvs(fake);
        expect(Object.keys(envs).sort()).toEqual(
            [...PLAIN_LAMBDAS, "graphql-web", "schema-setup"].sort()
        );
        for (const [name, env] of Object.entries(envs)) {
            if (name === "graphql-web") {
                continue;
            }
            expect(env, name).toMatchObject(getPostgresLambdaEnv(WITH_PROXY));
            expect(env, name).not.toHaveProperty("WEBINY_PG_POOL_MAX");
        }
    });

    it("is not set on any function without <Infra.Core.AuroraPostgres />", async () => {
        const fake = createFakeApi(NO_POSTGRES);
        addApiModulesWithWebFunction(fake, createProjectConfig(undefined));

        const envs = await getFunctionEnvs(fake);
        expect(Object.keys(envs).sort()).toEqual([...PLAIN_LAMBDAS, "graphql-web"].sort());
        for (const [name, env] of Object.entries(envs)) {
            expect(env, name).not.toHaveProperty("WEBINY_PG_POOL_MAX");
            expect(env, name).not.toHaveProperty("WEBINY_PG_HOST");
        }
    });
});

describe("the RDS certificates the API functions verify the database with", () => {
    beforeAll(() => {
        sealEnvVariables();
        process.env.AWS_REGION = process.env.AWS_REGION || "eu-central-1";
    });

    it("are the bundle in its code for the web function, whose runtime has no /var/runtime/ca-cert.pem", async () => {
        const fake = createFakeApi(WITH_PROXY);
        addApiModulesWithWebFunction(fake, createProjectConfig({}));

        const envs = await getFunctionEnvs(fake);
        expect(envs["graphql-web"].NODE_EXTRA_CA_CERTS).toBe("/var/task/rds-ca-bundle.pem");
        expect(envs["graphql-web"].WEBINY_PG_SSL).toBe("true");
    });

    it("stay the Lambda runtime's bundle for the plain Lambda functions", async () => {
        const fake = createFakeApi(WITH_PROXY);
        addApiModulesWithWebFunction(fake, createProjectConfig({}));

        const envs = await getFunctionEnvs(fake);
        for (const [name, env] of Object.entries(envs)) {
            if (name === "graphql-web") {
                continue;
            }
            expect(env.NODE_EXTRA_CA_CERTS, name).toBe("/var/runtime/ca-cert.pem");
        }
    });

    it("are not set on any function without <Infra.Core.AuroraPostgres />", async () => {
        const fake = createFakeApi(NO_POSTGRES);
        addApiModulesWithWebFunction(fake, createProjectConfig(undefined));

        const envs = await getFunctionEnvs(fake);
        for (const [name, env] of Object.entries(envs)) {
            expect(env, name).not.toHaveProperty("NODE_EXTRA_CA_CERTS");
        }
    });
});
