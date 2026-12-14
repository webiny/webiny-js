import React from "react";
import path from "path";
import fs from "fs";
import os from "os";
import { X509Certificate } from "crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import type { PulumiAppModuleDefinition } from "@webiny/pulumi";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import type {
    ApiBeforeWatch,
    GetApp,
    GetProjectConfigService,
    ProjectSdkParamsService,
    UiService
} from "@webiny/project/abstractions/index.js";
import {
    Supabase,
    SupabaseDatabase,
    supabaseParamsSchema
} from "@webiny/project-extensions-aws/extensions/Supabase.js";
import { AuroraPostgresCluster } from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import { PulumiOpenSearch } from "@webiny/project-extensions-aws/extensions/PulumiOpenSearch.js";
import { BlueGreenDeployments } from "@webiny/project-extensions-aws/extensions/BlueGreenDeployments.js";
import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/TenantStorageAuroraPostgres.js";
import {
    getPostgresConfigFromExtension,
    SupabaseDatabaseConfig
} from "~/pulumi/apps/extensions/getPostgresConfigFromExtension.js";
import {
    ApiSchemaSetup,
    createPostgresSecretPolicy,
    getPostgresWebFunctionEnv
} from "~/pulumi/apps/api/ApiSchemaSetup.js";
import { ApiGraphql } from "~/pulumi/apps/api/ApiGraphql.js";
import { ApiSupabaseSecrets } from "~/pulumi/apps/api/ApiSupabaseSecrets.js";
import { ApiGraphqlStream } from "~/pulumi/apps/api/ApiGraphqlStream.js";
import { ApiGraphqlWeb } from "~/pulumi/apps/api/ApiGraphqlWeb.js";
import { ApiFileManager } from "~/pulumi/apps/api/ApiFileManager.js";
import { ApiBackgroundTask } from "~/pulumi/apps/api/ApiBackgroundTask.js";
import { CoreOutput } from "~/pulumi/apps/common/CoreOutput.js";
import { VpcConfig } from "~/pulumi/apps/common/VpcConfig.js";
import { sealEnvVariables } from "~/pulumi/utils/lambdaEnvVariables.js";
import { AddCorePostgresImpl } from "~/extensions/Postgres/AddCorePostgres.js";
import { ValidateSupabaseBeforeCoreDeployImpl } from "~/extensions/Supabase/ValidateSupabaseBeforeCoreDeploy.js";
import { CopySupabaseCaAfterApiBuildImpl } from "~/extensions/Supabase/CopySupabaseCaAfterApiBuild.js";
import { SUPABASE_CA_SOURCE } from "~/extensions/Supabase/supabaseCa.js";
import { RefuseApiWatchWithPostgresImpl } from "~/extensions/ProjectAws/RefuseApiWatchWithPostgres.js";
import { getDefaultStorageFamily } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";
import { renderAwsConfig, toProjectConfig, useHostingType } from "./renderAwsConfig.js";

/**
 * `<Infra.Supabase />`: the API runs on a Supabase database, through the project's shared pooler.
 * The functions use the transaction pooler (6543) as `webiny_app.<ref>`, the schema setup the session
 * pooler (5432) as `webiny_migrator.<ref>`. Webiny creates no database, no RDS Proxy and needs no VPC.
 */

const POOLER = "aws-0-eu-west-1.pooler.supabase.com";
const REF = "abcdefghijklmnopqrst";
const APP_PASSWORD = "app-role-test-password";
const MIGRATOR_PASSWORD = "migrator-role-test-password";
/* The ARNs of the secrets the api app creates, as the fake app below names them. */
const APP_SECRET = "supabase-app-pg.arn";
const MIGRATOR_SECRET = "supabase-migrator-pg.arn";

const PARAMS = {
    poolerHost: POOLER,
    projectRef: REF,
    appPassword: APP_PASSWORD,
    migratorPassword: MIGRATOR_PASSWORD
};

const SUPABASE = SupabaseDatabaseConfig.fromExtension(PARAMS);

/* What every API function connects with: the transaction pooler, as the app role. */
const API_ENV = {
    WEBINY_PG_HOST: POOLER,
    WEBINY_PG_PORT: "6543",
    WEBINY_PG_DATABASE: "postgres",
    WEBINY_PG_USER: `webiny_app.${REF}`,
    WEBINY_PG_SECRET_ARN: APP_SECRET,
    WEBINY_PG_SSL: "true",
    WEBINY_PG_SSL_CA: "/var/task/supabase-ca.pem"
};

/* What only the schema-setup function gets on top: the session pooler, as the migrator role. */
const SETUP_ENV = {
    WEBINY_PG_SETUP_PORT: "5432",
    WEBINY_PG_SETUP_USER: `webiny_migrator.${REF}`,
    WEBINY_PG_SETUP_SECRET_ARN: MIGRATOR_SECRET,
    WEBINY_PG_SET_IDLE_SESSION_TIMEOUT: "false"
};

const asArray = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []);

const fileNames = (config: Record<string, any>, type: string) =>
    asArray(config[type]).map((hook: { src: string }) => hook.src.split("/").pop());

type ExtensionParams = Record<string, unknown>;

/* A project config holding the given extensions' params, keyed by extension component. */
const projectConfigWith = (extensions: Array<[unknown, ExtensionParams]>): IProjectConfigModel =>
    ({
        extensionsByType: (type: unknown) =>
            extensions.filter(([ext]) => ext === type).map(([, params]) => ({ params }))
    }) as unknown as IProjectConfigModel;

const getProjectConfigService = (extensions: Array<[unknown, ExtensionParams]>) =>
    ({
        execute: async () => projectConfigWith(extensions)
    }) as unknown as GetProjectConfigService.Interface;

/* GracefulError keeps the short reason as its cause and the "what to change" text as its message. */
const failure = async (promise: Promise<unknown>) => {
    try {
        await promise;
    } catch (error) {
        const graceful = error as Error & { cause?: Error };
        return { reason: graceful.cause?.message, message: graceful.message };
    }
    throw new Error("Expected the check to fail, and it passed.");
};

/* Resolves a Pulumi output (or a plain value) outside of a deployment. */
const resolve = <T,>(value: pulumi.Input<T>): Promise<T> => {
    return new Promise(done => pulumi.output(value).apply(done as (value: unknown) => void));
};

describe("<Infra.Supabase /> in an AWS project", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("aws");
    });

    afterEach(() => {
        restoreHostingType();
    });

    it("sets the database setup to pg, and adds its deploy check but nothing to the core app", async () => {
        const config = await renderAwsConfig(<Supabase {...PARAMS} />);

        expect(config["Project/DatabaseSetup"]).toEqual({ setupName: "pg" });
        expect(config["Infra/SupabaseDatabase"]).toEqual(PARAMS);
        expect(fileNames(config, "Core/BeforeDeploy")).toEqual([
            "ValidateSupabaseBeforeCoreDeploy.js"
        ]);
        // No cluster, no RDS Proxy: no core Pulumi module at all.
        expect(fileNames(config, "Core/Pulumi")).toEqual([]);
        expect(config["Infra/AuroraPostgresCluster"]).toBeUndefined();
    });

    it("builds the api with the Postgres handlers, knex + pg, and the Supabase CA in the bundle", async () => {
        const config = await renderAwsConfig(<Supabase {...PARAMS} />);

        expect(fileNames(config, "Project/Decorator")).toEqual(["ReplaceApiLambdaFnHandlers.js"]);
        expect(asArray(config["Project/Decorator"])[0].src).toContain("/Postgres/");
        expect(fileNames(config, "Api/AfterBuild")).toEqual([
            "CopyPgModulesAfterApiBuild.js",
            "CopySupabaseCaAfterApiBuild.js"
        ]);
    });

    it("adds the Postgres CMS storage and the ACO folder catalog to the api", async () => {
        const config = await renderAwsConfig(<Supabase {...PARAMS} />);

        expect(fileNames(config, "Api/Extension")).toEqual([
            "HeadlessCmsPgExtension.js",
            "AcoPgExtension.js"
        ]);
    });

    it("gives the api app its settings, with the defaults filled in", async () => {
        const defaults = await renderAwsConfig(<Supabase {...PARAMS} />);
        const custom = await renderAwsConfig(
            <Supabase
                {...PARAMS}
                database="webiny"
                appRole="cms_app"
                migratorRole="cms_owner"
                poolSize={4}
            />
        );

        const defaultConfig = getPostgresConfigFromExtension(toProjectConfig(defaults));
        const customConfig = getPostgresConfigFromExtension(toProjectConfig(custom));

        expect(defaultConfig).toBeInstanceOf(SupabaseDatabaseConfig);
        expect(defaultConfig).toMatchObject({
            poolerHost: POOLER,
            projectRef: REF,
            database: "postgres",
            appRole: "webiny_app",
            appPassword: APP_PASSWORD,
            migratorRole: "webiny_migrator",
            migratorPassword: MIGRATOR_PASSWORD,
            poolSize: 8
        });
        expect(customConfig).toBeInstanceOf(SupabaseDatabaseConfig);
        expect(customConfig).toMatchObject({
            database: "webiny",
            appRole: "cms_app",
            migratorRole: "cms_owner",
            poolSize: 4
        });
        expect((customConfig as SupabaseDatabaseConfig).poolerUser("cms_app")).toBe(
            `cms_app.${REF}`
        );
    });

    it("names Supabase, not Aurora, as the default storage in the deploy's storages line", async () => {
        const config = toProjectConfig(await renderAwsConfig(<Supabase {...PARAMS} />));

        expect(getDefaultStorageFamily(config)).toBe("Supabase Postgres");
    });

    it("refuses settings the pooler can't be reached or logged into with", () => {
        const invalid = (params: Record<string, unknown>) =>
            supabaseParamsSchema.safeParse({ ...PARAMS, ...params }).success;

        expect(supabaseParamsSchema.safeParse(PARAMS).success).toBe(true);
        expect(invalid({ poolerHost: `postgres://${POOLER}:6543` })).toBe(false);
        expect(invalid({ projectRef: "Not-A-Ref" })).toBe(false);
        expect(invalid({ appPassword: "" })).toBe(false);
        expect(invalid({ migratorPassword: undefined })).toBe(false);
        expect(invalid({ appRole: "Webiny App" })).toBe(false);
        expect(invalid({ poolSize: 0 })).toBe(false);
    });
});

describe("deploy core with <Infra.Supabase />", () => {
    const SUPABASE_EXTENSION: [unknown, ExtensionParams] = [SupabaseDatabase, PARAMS];

    const validate = (extensions: Array<[unknown, ExtensionParams]>) => {
        return new ValidateSupabaseBeforeCoreDeployImpl(
            getProjectConfigService(extensions)
        ).execute();
    };

    it("passes without a VPC", async () => {
        await expect(validate([SUPABASE_EXTENSION])).resolves.toBeUndefined();
    });

    it("adds no Aurora cluster or RDS Proxy to the core app", async () => {
        const added: unknown[] = [];
        const app = {
            env: { isProduction: true },
            addModule: (def: unknown) => added.push(def),
            addOutputs: (outputs: unknown) => added.push(outputs),
            getModule: () => undefined
        };

        await new AddCorePostgresImpl(getProjectConfigService([SUPABASE_EXTENSION])).execute(
            app as never
        );

        expect(added).toEqual([]);
    });

    it("stops with <Infra.AuroraPostgres /> as well", async () => {
        const result = await failure(validate([SUPABASE_EXTENSION, [AuroraPostgresCluster, {}]]));
        expect(result.reason).toBe("Cannot deploy Supabase and Aurora Postgres together.");
    });

    it("stops with OpenSearch or blue-green deployments, which are DynamoDB-only", async () => {
        const openSearch = await failure(
            validate([SUPABASE_EXTENSION, [PulumiOpenSearch, { enabled: true }]])
        );
        expect(openSearch.reason).toBe("Cannot deploy Postgres with OpenSearch enabled.");

        const blueGreen = await failure(
            validate([SUPABASE_EXTENSION, [BlueGreenDeployments, { enabled: true }]])
        );
        expect(blueGreen.reason).toBe("Cannot deploy Postgres with blue-green deployments.");
    });

    it("stops with a tenant storage, which isn't supported next to Supabase yet", async () => {
        const result = await failure(
            validate([
                SUPABASE_EXTENSION,
                [TenantStorageAuroraPostgres, { id: "pg-eu", label: "EU" }]
            ])
        );
        expect(result.reason).toBe("Cannot deploy Supabase with tenant storages.");
        expect(result.message).toContain("<Infra.TenantStorage.AuroraPostgres>");
    });
});

interface RecordedResource {
    type: unknown;
    name: string;
    config: Record<string, any>;
    opts: Record<string, any>;
    output: Record<string, any>;
}

/* A resource's outputs: what it was configured with, else a string naming it, e.g. `graphql.arn`. */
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
                    value = `https://${name}.lambda-url.aws/`;
                }
                outputs.set(prop, pulumi.output(value));
            }
            return outputs.get(prop);
        }
    });
};

/*
 * A stand-in for the api Pulumi app, with a core stack that has no Postgres outputs (Supabase adds
 * none), with the api's functions as `createApiPulumiApp` adds them for `<Infra.Supabase />`.
 */
const createSupabaseApi = (supabase: SupabaseDatabaseConfig, { isProduction = false } = {}) => {
    const resources: RecordedResource[] = [];
    const modules = new Map<unknown, unknown>();

    modules.set(
        CoreOutput,
        pulumi.output({
            eventBusName: "event-bus",
            eventBusArn: "event-bus-arn",
            fileManagerBucketId: "fm-bucket"
        })
    );
    modules.set(VpcConfig, {
        functionVpcConfig: pulumi.output({ subnetIds: [], securityGroupIds: [] }),
        enabled: pulumi.output(false)
    });

    const app = {
        env: { name: isProduction ? "prod" : "dev", isProduction },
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

    // As `createApiPulumiApp`: the secrets first, then both functions of the bundle get the same env.
    const secrets = app.addModule(ApiSupabaseSecrets as never, { supabase }) as ApiSupabaseSecrets;
    const graphqlEnv = { DB_TABLE: "", ...supabase.toLambdaEnv(secrets.app.secret.output.arn) };
    app.addModule(ApiGraphql as never, { env: graphqlEnv });
    app.addModule(ApiGraphqlStream as never, { env: graphqlEnv });
    app.addModule(ApiGraphqlWeb as never, {
        namePrefix: "",
        vpc: null,
        env: getPostgresWebFunctionEnv(supabase)
    });
    app.addModule(ApiFileManager as never, { env: {}, functionUrl: true });
    app.addModule(ApiBackgroundTask as never);
    app.addModule(ApiSchemaSetup as never, {
        supabase,
        serviceManifests: [],
        trigger: "deploy-1"
    });

    const one = (type: unknown, name: string) => {
        const resource = resources.find(item => item.type === type && item.name === name);
        expect(resource, `${name} is created`).toBeDefined();
        return resource!;
    };

    /* Every function's env by name: the plain Lambda functions' and the web function's. */
    const functionEnvs = async () => {
        const envs: Record<string, Record<string, string>> = {};
        for (const fn of resources.filter(resource => resource.type === aws.lambda.Function)) {
            envs[fn.name] = (await resolve(fn.config.environment)).variables;
        }
        const revision = one(aws.lambdaweb.FunctionRevision, "graphql-web-revision");
        envs["graphql-web"] = (await resolve(
            revision.config.serviceConfig.environmentVariables
        )) as Record<string, string>;
        return envs;
    };

    return { resources, one, functionEnvs };
};

const PLAIN_LAMBDAS = ["background-task", "fm-download", "graphql", "graphql-stream"];

describe("the API's functions on <Infra.Supabase />", () => {
    let restoreRegion: string | undefined;

    beforeAll(() => {
        sealEnvVariables();
        restoreRegion = process.env.AWS_REGION;
        // The background-task and fm-download functions add the region's `sharp` layer.
        process.env.AWS_REGION = process.env.AWS_REGION || "eu-west-1";
    });

    afterAll(() => {
        if (restoreRegion === undefined) {
            delete process.env.AWS_REGION;
        }
    });

    it("connect through the transaction pooler as the app role, verifying TLS with the Supabase CA", async () => {
        const envs = await createSupabaseApi(SUPABASE).functionEnvs();

        expect(Object.keys(envs).sort()).toEqual(
            [...PLAIN_LAMBDAS, "graphql-web", "schema-setup"].sort()
        );
        for (const [name, env] of Object.entries(envs)) {
            expect(env, name).toMatchObject(API_ENV);
            // No RDS certificates and no cluster writer: there's no Aurora.
            expect(env, name).not.toHaveProperty("NODE_EXTRA_CA_CERTS");
            expect(env, name).not.toHaveProperty("WEBINY_PG_WRITER_HOST");
            expect(env, name).not.toHaveProperty("WEBINY_PG_PASSWORD");
            expect(JSON.stringify(env), name).not.toContain(APP_PASSWORD);
            expect(JSON.stringify(env), name).not.toContain(MIGRATOR_PASSWORD);
        }
    });

    it("keep their passwords out of the env, in the secrets the deploy creates", () => {
        expect(SUPABASE.toLambdaEnv(APP_SECRET)).toEqual(API_ENV);
        expect(SUPABASE.toSchemaSetupEnv(MIGRATOR_SECRET)).toEqual(SETUP_ENV);
    });

    it("store each role's password in a secret of its own, as the role's pooler user", async () => {
        const api = createSupabaseApi(SUPABASE);
        const secrets = api.resources.filter(
            resource => resource.type === aws.secretsmanager.Secret
        );
        expect(secrets.map(secret => secret.name).sort()).toEqual([
            "supabase-app-pg",
            "supabase-migrator-pg"
        ]);

        const stored = async (name: string) => {
            const version = api.one(aws.secretsmanager.SecretVersion, name);
            expect(await resolve(version.config.secretId)).toBe(
                await resolve(api.one(aws.secretsmanager.Secret, name).output.id)
            );
            const secretString = version.config.secretString as pulumi.Output<string>;
            // Encrypted in the Pulumi state.
            expect(await secretString.isSecret, name).toBe(true);
            return JSON.parse(await resolve(secretString));
        };

        expect(await stored("supabase-app-pg")).toEqual({
            username: `webiny_app.${REF}`,
            password: APP_PASSWORD
        });
        expect(await stored("supabase-migrator-pg")).toEqual({
            username: `webiny_migrator.${REF}`,
            password: MIGRATOR_PASSWORD
        });
    });

    it("let a destroyed environment be deployed again at once, but keep production's secrets for 7 days", () => {
        const recovery = (api: ReturnType<typeof createSupabaseApi>) =>
            ["supabase-app-pg", "supabase-migrator-pg"].map(
                name => api.one(aws.secretsmanager.Secret, name).config.recoveryWindowInDays
            );

        expect(recovery(createSupabaseApi(SUPABASE))).toEqual([0, 0]);
        expect(recovery(createSupabaseApi(SUPABASE, { isProduction: true }))).toEqual([7, 7]);
    });

    it("give the schema setup the session pooler as the migrator role, which no other function gets", async () => {
        const envs = await createSupabaseApi(SUPABASE).functionEnvs();

        expect(envs["schema-setup"]).toMatchObject({ ...API_ENV, ...SETUP_ENV });
        expect(envs["schema-setup"].WEBINY_PG_SETUP_PORT).not.toBe(envs.graphql.WEBINY_PG_PORT);
        expect(envs["schema-setup"].WEBINY_PG_SETUP_USER).not.toBe(envs.graphql.WEBINY_PG_USER);

        for (const [name, env] of Object.entries(envs)) {
            if (name === "schema-setup") {
                continue;
            }
            const setupNames = Object.keys(env).filter(
                key => key.startsWith("WEBINY_PG_SETUP") || key.startsWith("WEBINY_PG_SET_")
            );
            expect(setupNames, name).toEqual([]);
        }
    });

    it("keep a pool of 8 in the web function and 1 in the plain Lambda functions", async () => {
        const envs = await createSupabaseApi(SUPABASE).functionEnvs();
        const custom = await createSupabaseApi(
            SupabaseDatabaseConfig.fromExtension({ ...PARAMS, poolSize: 4 })
        ).functionEnvs();

        expect(envs["graphql-web"].WEBINY_PG_POOL_MAX).toBe("8");
        expect(custom["graphql-web"].WEBINY_PG_POOL_MAX).toBe("4");
        for (const name of PLAIN_LAMBDAS) {
            expect(envs[name], name).not.toHaveProperty("WEBINY_PG_POOL_MAX");
        }
    });

    it("let the shared API role read only the app's secret", async () => {
        const api = createSupabaseApi(SUPABASE);
        const policy = api.one(aws.iam.RolePolicy, "api-lambda-pg-secret");

        expect(JSON.parse(await resolve(policy.config.policy as pulumi.Output<string>))).toEqual(
            createPostgresSecretPolicy([APP_SECRET])
        );
    });

    it("run the schema setup with its own role, the only one that can read the migrator's secret", async () => {
        const api = createSupabaseApi(SUPABASE);
        const graphqlRole = api.one(aws.iam.Role, "api-lambda-role");
        const setupRole = api.one(aws.iam.Role, "api-schema-setup-role");
        const setupSecret = api.one(aws.iam.RolePolicy, "api-schema-setup-pg-secret");

        expect(await resolve(setupSecret.config.role)).toBe(await resolve(setupRole.output.id));
        expect(JSON.parse(await resolve(setupSecret.config.policy as pulumi.Output<string>))).toEqual(
            createPostgresSecretPolicy([APP_SECRET, MIGRATOR_SECRET])
        );

        // The GraphQL function's policy, as the API role has.
        const attachment = (name: string) => api.one(aws.iam.RolePolicyAttachment, name);
        const setupAttachment = attachment("api-schema-setup-role-policy");
        const graphqlAttachment = attachment("api-lambda-role-policy");
        expect(await resolve(setupAttachment.config.policyArn)).toBe(
            await resolve(graphqlAttachment.config.policyArn)
        );

        const setupRoleArn = await resolve(setupRole.output.arn);
        const graphqlRoleArn = await resolve(graphqlRole.output.arn);
        for (const fn of api.resources.filter(resource => resource.type === aws.lambda.Function)) {
            const roleArn = await resolve(fn.config.role);
            if (fn.name === "schema-setup") {
                expect(roleArn).toBe(setupRoleArn);
            } else {
                expect(roleArn, fn.name).not.toBe(setupRoleArn);
            }
        }
        expect(await resolve(api.one(aws.lambda.Function, "graphql").config.role)).toBe(
            graphqlRoleArn
        );

        const invocation = api.one(aws.lambda.Invocation, "schema-setup");
        expect(invocation.opts.dependsOn).toContain(setupSecret.output);
        // The passwords are in the secrets before the setup reads them.
        for (const name of ["supabase-app-pg", "supabase-migrator-pg"]) {
            expect(invocation.opts.dependsOn).toContain(
                api.one(aws.secretsmanager.SecretVersion, name).output
            );
        }
    });

    it("create no Aurora cluster, RDS Proxy or VPC resources", () => {
        const { resources } = createSupabaseApi(SUPABASE);

        const unwanted = resources.filter(resource =>
            [aws.rds.Cluster, aws.rds.Proxy, aws.ec2.Vpc, aws.ec2.SecurityGroup].includes(
                resource.type as never
            )
        );
        expect(unwanted).toEqual([]);
    });
});

describe("the api build with <Infra.Supabase />", () => {
    let workspace: string;

    beforeEach(() => {
        workspace = fs.mkdtempSync(path.join(os.tmpdir(), "supabase-ca-"));
    });

    afterEach(() => {
        fs.rmSync(workspace, { recursive: true, force: true });
    });

    const runHook = async () => {
        const pathModel = (folder: string): unknown => ({
            join: (name: string) => pathModel(path.join(folder, name)),
            toString: () => folder
        });
        const getApp = {
            execute: () => ({ paths: { workspaceFolder: pathModel(workspace) } })
        } as unknown as GetApp.Interface;
        const ui = { info: () => {} } as unknown as UiService.Interface;
        await new CopySupabaseCaAfterApiBuildImpl(getApp, ui).execute();
    };

    it("puts the Supabase root CA into the Lambda functions' and the web function's bundles", async () => {
        for (const folder of ["build", "build-web"]) {
            fs.mkdirSync(path.join(workspace, "graphql", folder), { recursive: true });
        }

        await runHook();

        for (const folder of ["build", "build-web"]) {
            const copied = fs.readFileSync(
                path.join(workspace, "graphql", folder, "supabase-ca.pem"),
                "utf8"
            );
            const certificate = new X509Certificate(copied);
            expect(certificate.subject).toContain("CN=Supabase Root 2021 CA");
            expect(certificate.ca).toBe(true);
            expect(new Date(certificate.validTo).getTime()).toBeGreaterThan(Date.now());
        }
    });

    it("skips the web function's bundle when it isn't built", async () => {
        fs.mkdirSync(path.join(workspace, "graphql", "build"), { recursive: true });

        await runHook();

        expect(fs.existsSync(path.join(workspace, "graphql", "build", "supabase-ca.pem"))).toBe(
            true
        );
        expect(fs.existsSync(path.join(workspace, "graphql", "build-web"))).toBe(false);
    });

    it("ships the certificate with the package", () => {
        expect(fs.existsSync(SUPABASE_CA_SOURCE)).toBe(true);
    });
});

describe("watching the API with <Infra.Supabase />", () => {
    it("is refused, naming <Infra.Supabase /> and the CA certificate in the deployed code", async () => {
        const hook: ApiBeforeWatch.Interface = new RefuseApiWatchWithPostgresImpl(
            getProjectConfigService([[SupabaseDatabase, PARAMS]]),
            { get: () => ({ env: "dev" }) } as unknown as ProjectSdkParamsService.Interface
        );

        const result = await failure(
            Promise.resolve(hook.execute({ app: "api" } as ApiBeforeWatch.Params))
        );
        expect(result.reason).toBe("Cannot watch the API of a project that uses Postgres on AWS.");
        expect(result.message).toContain("<Infra.Supabase />");
        expect(result.message).toContain("CA certificate");
    });
});
