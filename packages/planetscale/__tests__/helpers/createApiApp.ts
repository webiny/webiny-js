import { expect } from "vitest";
import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import type { PulumiAppModuleDefinition } from "@webiny/pulumi";
import type { ApiPulumiApp } from "@webiny/project-aws/pulumi/apps/api/createApiPulumiApp.js";
import { ApiSchemaSetup } from "@webiny/project-aws/pulumi/apps/api/ApiSchemaSetup.js";
import { ApiTenantStoragesSecret } from "@webiny/project-aws/pulumi/apps/api/ApiTenantStoragesSecret.js";
import { ApiGraphql } from "@webiny/project-aws/pulumi/apps/api/ApiGraphql.js";
import { ApiGraphqlStream } from "@webiny/project-aws/pulumi/apps/api/ApiGraphqlStream.js";
import { ApiGraphqlWeb } from "@webiny/project-aws/pulumi/apps/api/ApiGraphqlWeb.js";
import { ApiFileManager } from "@webiny/project-aws/pulumi/apps/api/ApiFileManager.js";
import { ApiBackgroundTask } from "@webiny/project-aws/pulumi/apps/api/ApiBackgroundTask.js";
import { CoreOutput } from "@webiny/project-aws/pulumi/apps/common/CoreOutput.js";
import type { TenantStorageOutput } from "@webiny/project-aws/pulumi/apps/common/CoreOutput.js";
import { VpcConfig } from "@webiny/project-aws/pulumi/apps/common/VpcConfig.js";
import type { ApiSchemaSetupParams } from "@webiny/project-aws/pulumi/apps/api/ApiSchemaSetup.js";
import {
    PostgresDatabaseConfig,
    type PostgresConfig
} from "@webiny/project-aws/pulumi/apps/extensions/PostgresDatabaseConfig.js";

export interface RecordedResource {
    type: unknown;
    name: string;
    /** The resource's config, as it is when the resource is created. */
    raw: Record<string, any>;
    config: Record<string, any>;
    opts: Record<string, any>;
    output: Record<string, any>;
}

/* Resolves a Pulumi output (or a plain value) outside of a deployment. */
export const resolve = <T>(value: pulumi.Input<T>): Promise<T> => {
    return new Promise(done => pulumi.output(value).apply(done as (value: unknown) => void));
};

/*
 * A resource's config as `createPulumiApp` hands it out: reading a key gives its setter, which takes
 * a value or a function of the current one; `clone()` copies it.
 */
const createConfigProxy = (target: Record<string, any>) => {
    return new Proxy(target, {
        get(_, key: string | symbol) {
            if (key === "clone") {
                return () => ({ ...target });
            }
            return (value: unknown) => {
                if (typeof value === "function") {
                    const modifier = value as (current: unknown) => unknown;
                    target[key as string] = pulumi
                        .output(target[key as string])
                        .apply(current => pulumi.output(modifier(current)));
                } else {
                    target[key as string] = value;
                }
            };
        }
    });
};

/*
 * A resource's outputs, as the resource is once created: what it was configured with by then, else a
 * string naming it, e.g. `graphql.arn`.
 */
const createOutputs = (name: string, created: Promise<Record<string, any>>) => {
    const outputs = new Map<string, pulumi.Output<unknown>>();
    return new Proxy({} as Record<string, pulumi.Output<any>>, {
        get: (_, prop: string | symbol) => {
            if (typeof prop === "symbol") {
                return undefined;
            }
            if (!outputs.has(prop)) {
                const value = pulumi.output(created).apply(config => {
                    if (prop in config) {
                        return config[prop];
                    }
                    if (prop === "functionUrl") {
                        return `https://${name}.lambda-url.aws/`;
                    }
                    return `${name}.${prop}`;
                });
                outputs.set(prop, value);
            }
            return outputs.get(prop);
        }
    });
};

/**
 * A stand-in for the api Pulumi app with an external Postgres database, as `createApiPulumiApp`
 * builds it: a core stack with no Postgres outputs, the API's functions with no database env, the
 * web function's pool and concurrency, and the schema-setup function with no cluster secrets. `resources` are the
 * ones an `ApiPulumi` handler reads. `create()` then creates every resource, as the deploy does
 * after the handlers ran: outputs resolve only from then on.
 */
export interface CreateApiAppOptions {
    isProduction?: boolean;
    /*
     * The `graphql` function's env from the api app itself. Default: none for the database (an
     * external default database, or DynamoDB's table name).
     */
    graphqlEnv?: Record<string, pulumi.Input<string>>;
    /* The web function's env from the api app. Default: the default database's. */
    webEnv?: Record<string, string>;
    /*
     * With extra storages of any kind: the core's `storages` output, which may have none of its own.
     * The api app then keeps the storages' connections in a secret.
     */
    coreStorages?: TenantStorageOutput[];
    /* What the api app passes `ApiSchemaSetup` besides the manifests (Aurora clusters). */
    schemaSetup?: Partial<ApiSchemaSetupParams>;
}

export const createApiApp = (
    postgres: PostgresConfig | undefined,
    {
        isProduction = false,
        graphqlEnv,
        webEnv,
        coreStorages,
        schemaSetup = {}
    }: CreateApiAppOptions = {}
) => {
    const resources: RecordedResource[] = [];
    const modules = new Map<unknown, unknown>();
    const creations: Array<() => void> = [];

    modules.set(
        CoreOutput,
        pulumi.output({
            eventBusName: "event-bus",
            eventBusArn: "event-bus-arn",
            fileManagerBucketId: "fm-bucket",
            storages: coreStorages
        })
    );
    modules.set(VpcConfig, {
        functionVpcConfig: pulumi.output({ subnetIds: [], securityGroupIds: [] }),
        enabled: pulumi.output(false)
    });

    const app = {
        env: { name: isProduction ? "prod" : "dev", isProduction },
        paths: { workspace: "/project/.webiny/workspaces/apps/api" },
        resources: {} as Record<string, any>,
        addResource(
            type: unknown,
            resource: { name: string; config: Record<string, any>; opts?: Record<string, any> }
        ) {
            let create: (config: Record<string, any>) => void = () => {};
            const created = new Promise<Record<string, any>>(done => {
                create = done;
            });
            const raw = resource.config;
            const recorded: RecordedResource = {
                type,
                name: resource.name,
                raw,
                config: createConfigProxy(raw),
                opts: resource.opts || {},
                output: createOutputs(resource.name, created)
            };
            creations.push(() => create(raw));
            resources.push(recorded);
            return recorded;
        },
        addHandler() {
            return pulumi.output("handler");
        },
        addModule(def: PulumiAppModuleDefinition<unknown, unknown>, config?: unknown) {
            const module = def.run(app as never, config);
            modules.set(def, module);
            return module;
        },
        getModule(def: unknown) {
            if (!modules.has(def)) {
                throw new Error(`No module ${String((def as { name?: string }).name)}.`);
            }
            return modules.get(def);
        }
    };

    // As `createApiPulumiApp` with an external database: no `WEBINY_PG_*` env from the core app.
    const env = graphqlEnv ?? { DB_TABLE: "" };
    let tenantStoragesSecret: ApiTenantStoragesSecret | undefined;
    if (coreStorages) {
        tenantStoragesSecret = app.addModule(
            ApiTenantStoragesSecret as never
        ) as ApiTenantStoragesSecret;
        app.resources.tenantStoragesSecret = tenantStoragesSecret;
        Object.assign(env, tenantStoragesSecret.env);
    }
    app.resources.graphql = app.addModule(ApiGraphql as never, { env });
    app.resources.graphqlStream = app.addModule(ApiGraphqlStream as never, { env });
    app.resources.graphqlWeb = app.addModule(ApiGraphqlWeb as never, {
        namePrefix: "",
        vpc: null,
        env: webEnv ?? postgres?.toWebFunctionEnv() ?? {},
        maxConcurrencyPerEnvironment: PostgresDatabaseConfig.webFunctionConcurrency(postgres)
    });
    app.resources.fileManager = app.addModule(ApiFileManager as never, {
        env: {},
        functionUrl: true
    });
    app.resources.backgroundTask = app.addModule(ApiBackgroundTask as never);
    app.resources.schemaSetup = app.addModule(ApiSchemaSetup as never, {
        serviceManifests: [],
        trigger: "deploy-1",
        tenantStoragesSecret,
        ...schemaSetup
    });

    const one = (type: unknown, name: string) => {
        const resource = resources.find(item => item.type === type && item.name === name);
        expect(resource, `${name} is created`).toBeDefined();
        return resource!;
    };

    /** Creates every resource: their outputs resolve, with their configs as they are now. */
    const create = () => {
        creations.forEach(creation => creation());
    };

    /* Every function's env by name, once created: the plain Lambda functions' and the web function's. */
    const functionEnvs = async () => {
        create();
        const envs: Record<string, Record<string, string>> = {};
        for (const fn of resources.filter(resource => resource.type === aws.lambda.Function)) {
            envs[fn.name] = (await resolve(fn.raw.environment)).variables;
        }
        const revision = one(aws.lambdaweb.FunctionRevision, "graphql-web-revision");
        envs["graphql-web"] = (await resolve(
            revision.raw.serviceConfig.environmentVariables
        )) as Record<string, string>;
        return envs;
    };

    /* The entries in the secret the API reads its extra storages from. */
    const storageEntries = async (): Promise<Array<{ id: string }>> => {
        const version = one(aws.secretsmanager.SecretVersion, "tenant-storages");
        return JSON.parse(await resolve(version.raw.secretString as pulumi.Output<string>));
    };

    return {
        app: app as unknown as ApiPulumiApp,
        resources,
        one,
        create,
        functionEnvs,
        storageEntries
    };
};
