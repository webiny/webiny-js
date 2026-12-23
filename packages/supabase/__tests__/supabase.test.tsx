import React from "react";
import path from "path";
import fs from "fs";
import os from "os";
import { X509Certificate } from "crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import type {
    ApiBeforeWatch,
    GetApp,
    GetProjectConfigService,
    ProjectSdkParamsService,
    UiService
} from "@webiny/project/abstractions/index.js";
import { AuroraPostgresCluster } from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import { PulumiOpenSearch } from "@webiny/project-extensions-aws/extensions/PulumiOpenSearch.js";
import { BlueGreenDeployments } from "@webiny/project-extensions-aws/extensions/BlueGreenDeployments.js";
import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/TenantStorageAuroraPostgres.js";
import { ExternalPostgresConfig } from "@webiny/project-aws/pulumi/apps/extensions/ExternalPostgresConfig.js";
import { PostgresDatabaseConfig } from "@webiny/project-aws/pulumi/apps/extensions/PostgresDatabaseConfig.js";
import { DefaultStorage } from "@webiny/project-aws/pulumi/apps/extensions/DefaultStorage.js";
import { createPostgresSecretPolicy } from "@webiny/project-aws/pulumi/apps/api/ApiSchemaSetup.js";
import { AddCorePostgresImpl } from "@webiny/project-aws/extensions/Postgres/AddCorePostgres.js";
import { RefuseApiWatchWithPostgresImpl } from "@webiny/project-aws/extensions/ProjectAws/RefuseApiWatchWithPostgres.js";
import { sealEnvVariables } from "@webiny/project-aws/pulumi/utils/lambdaEnvVariables.js";
import projectAwsDefinitions from "@webiny/project-aws/extensions/ProjectAws/definitions.js";
import awsExtensionDefinitions from "@webiny/project-aws/extensions/definitions.js";
import { Supabase } from "~/Supabase.js";
import { SUPABASE_EXTENSION_TYPE, supabaseParamsSchema } from "~/params.js";
import { SupabaseConfig, SupabaseTenantStorage } from "~/infra/SupabaseConfig.js";
import { addSupabaseToApi, SupabaseApiPulumiImpl } from "~/infra/SupabaseApiPulumi.js";
import { ValidateSupabaseBeforeCoreDeployImpl } from "~/infra/ValidateSupabaseBeforeCoreDeploy.js";
import { CopySupabaseCaAfterApiBuildImpl } from "~/infra/CopySupabaseCaAfterApiBuild.js";
import { UseLocalSupabaseCaInApiWatchImpl } from "~/infra/UseLocalSupabaseCaInApiWatch.js";
import { LAMBDA_SUPABASE_CA, SUPABASE_CA_SOURCE } from "~/infra/supabaseCa.js";
import { LocalInvocationEnv } from "@webiny/project-aws/features/Watch/LocalInvocationEnv.js";
import type { TenantStoragesSecretReader } from "@webiny/project-aws/features/Watch/TenantStoragesSecretReader.js";
import { DefaultWatchLocalFilesService } from "@webiny/project-aws/services/WatchLocalFilesService/WatchLocalFilesService.js";
import { renderAwsConfig, toProjectConfig, useHostingType } from "./helpers/renderAwsConfig.js";
import { createApiApp, resolve } from "./helpers/createApiApp.js";

/**
 * `<Infra.Core.Supabase />`: the API runs on a Supabase database, through the project's shared
 * pooler. The functions use the transaction pooler (6543) as `webiny_app.<ref>`, the schema setup
 * the session pooler (5432) as `webiny_migrator.<ref>`. Webiny creates no database, no RDS Proxy
 * and needs no VPC.
 */

const POOLER = "aws-0-eu-west-1.pooler.supabase.com";
const REF = "abcdefghijklmnopqrst";
const APP_PASSWORD = "app-role-test-password";
const MIGRATOR_PASSWORD = "migrator-role-test-password";
/* The ARNs of the secrets the api app creates, as the stand-in app names them. */
const APP_SECRET = "supabase-app-pg.arn";
const MIGRATOR_SECRET = "supabase-migrator-pg.arn";

const PARAMS = {
    poolerHost: POOLER,
    projectRef: REF,
    appPassword: APP_PASSWORD,
    migratorPassword: MIGRATOR_PASSWORD
};

const SUPABASE = SupabaseConfig.fromParams(PARAMS);

/* The external database `<Infra.Core.Supabase />` renders, as the api app reads it. */
const EXTERNAL_POSTGRES = new ExternalPostgresConfig({
    storageFamily: "Supabase Postgres",
    poolSize: 8
});

/* What every API function connects with: the transaction pooler, as the app role. */
const API_ENV = {
    WEBINY_PG_HOST: POOLER,
    WEBINY_PG_PORT: "6543",
    WEBINY_PG_DATABASE: "postgres",
    WEBINY_PG_USER: `webiny_app.${REF}`,
    WEBINY_PG_SECRET_ARN: APP_SECRET,
    WEBINY_PG_SSL: "true",
    WEBINY_PG_SSL_CA: "/var/task/supabase-ca.pem",
    // The schema its tables live in, sent at connect as the `search_path`.
    WEBINY_PG_SCHEMA: "webiny"
};

/* What only the schema-setup function gets on top: the session pooler, as the migrator role. */
const SETUP_ENV = {
    WEBINY_PG_SETUP_PORT: "5432",
    WEBINY_PG_SETUP_USER: `webiny_migrator.${REF}`,
    WEBINY_PG_SETUP_SECRET_ARN: MIGRATOR_SECRET
};

const asArray = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []);

const fileNames = (config: Record<string, any>, type: string) =>
    asArray(config[type]).map((hook: { src: string }) => hook.src.split("/").pop());

type ExtensionParams = Record<string, unknown>;

/* A project config holding the given extensions' params, keyed by extension component or type. */
const projectConfigWith = (extensions: Array<[unknown, ExtensionParams]>): IProjectConfigModel =>
    ({
        extensionsByType: (type: unknown) =>
            extensions.filter(([ext]) => ext === type).map(([, params]) => ({ params }))
    }) as unknown as IProjectConfigModel;

const getProjectConfigService = (extensions: Array<[unknown, ExtensionParams]>) =>
    ({
        execute: async () => projectConfigWith(extensions)
    }) as unknown as GetProjectConfigService.Interface;

/*
 * GracefulError keeps the short reason as its cause and the "what to change" text as its message.
 * Takes the check as a function, so it catches a check that throws before it returns a promise.
 */
const failure = async (check: () => unknown) => {
    try {
        await check();
    } catch (error) {
        const graceful = error as Error & { cause?: Error };
        return { reason: graceful.cause?.message, message: graceful.message };
    }
    throw new Error("Expected the check to fail, and it passed.");
};

/* The api app with the external database, and `<Infra.Core.Supabase />`'s Pulumi part on top. */
const createSupabaseApi = (supabase = SUPABASE, options: { isProduction?: boolean } = {}) => {
    const api = createApiApp(
        new ExternalPostgresConfig({
            storageFamily: EXTERNAL_POSTGRES.storageFamily,
            poolSize: supabase.poolSize
        }),
        options
    );
    addSupabaseToApi(api.app, supabase);
    return api;
};

describe("<Infra.Core.Supabase /> in an AWS project's config", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("aws");
    });

    afterEach(() => {
        restoreHostingType();
    });

    it("renders an external Postgres database, named Supabase, with the pg database setup", async () => {
        const config = await renderAwsConfig(<Supabase {...PARAMS} />);

        expect(config["Project/DatabaseSetup"]).toEqual({ setupName: "pg" });
        expect(config[SUPABASE_EXTENSION_TYPE]).toEqual(PARAMS);
        expect(config["Infra/ExternalPostgres"]).toEqual({
            storageFamily: "Supabase Postgres",
            component: "<Infra.Core.Supabase />",
            poolSize: 8
        });
        expect(config["Infra/AuroraPostgresCluster"]).toBeUndefined();
    });

    it("registers its definition, so the project SDK keeps it when it reads the config", async () => {
        const config = await renderAwsConfig(<Supabase {...PARAMS} />);

        // What the SDK knows in an AWS project: the definitions `ProjectAws` registers, plus those of
        // every `<ExtensionDefinitions>` in the config. It skips any other type, as if not rendered.
        const known = new Set(
            [...projectAwsDefinitions, ...awsExtensionDefinitions].map(def => def.type)
        );
        const registered = asArray(config["Project/ExtensionDefinitions"]);
        for (const { src } of registered) {
            const { default: definitions } = await import(src.replace(/\.js$/, ".ts"));
            for (const def of definitions) {
                known.add(def.type);
            }
        }

        expect(registered.map(({ src }: { src: string }) => src)).toEqual([
            path.join(path.dirname(SUPABASE_CA_SOURCE), "..", "definitions.js")
        ]);
        // Nothing reads these two by type, only the api extension each renders, as with Aurora.
        const wrappers = ["Project/HeadlessCmsPg", "Project/AcoPg"];
        const skipped = Object.keys(config).filter(type => !known.has(type));
        expect(skipped.filter(type => !wrappers.includes(type))).toEqual([]);
        expect(known.has(SUPABASE_EXTENSION_TYPE)).toBe(true);
    });

    it("fails to read its settings, instead of finding none, if its definition isn't registered", async () => {
        const config = await renderAwsConfig(<Supabase {...PARAMS} />);
        expect(SupabaseConfig.fromProjectConfig(toProjectConfig(config))).toBeDefined();

        // What broke the first Phase 8 deploy: nothing registered the package's definitions, so the
        // SDK dropped `Infra/Supabase`, and its Pulumi found no settings and connected nothing.
        const { ["Project/ExtensionDefinitions"]: _definitions, ...unregistered } = config;
        expect(() => SupabaseConfig.fromProjectConfig(toProjectConfig(unregistered))).toThrow(
            /Infra\/Supabase.*no definition is registered for it/
        );
    });

    it("hooks its own deploy check, Pulumi, build step and watch step, and nothing into the core app", async () => {
        const config = await renderAwsConfig(<Supabase {...PARAMS} />);

        expect(fileNames(config, "Core/BeforeDeploy")).toEqual([
            "ValidateSupabaseBeforeCoreDeploy.js"
        ]);
        // No cluster, no RDS Proxy: no core Pulumi module at all.
        expect(fileNames(config, "Core/Pulumi")).toEqual([]);
        expect(fileNames(config, "Api/Pulumi")).toEqual(["SupabaseApiPulumi.js"]);
        expect(fileNames(config, "Api/BeforeWatch")).toEqual(["UseLocalSupabaseCaInApiWatch.js"]);

        // Every hook of its own is in this package.
        for (const type of ["Core/BeforeDeploy", "Api/Pulumi", "Api/BeforeWatch"]) {
            for (const hook of asArray(config[type])) {
                expect(hook.src, type).toContain(`${path.sep}supabase${path.sep}`);
            }
        }
    });

    it("builds the api with the Postgres handlers, knex + pg and the Supabase CA, but no RDS CA", async () => {
        const config = await renderAwsConfig(<Supabase {...PARAMS} />);

        expect(fileNames(config, "Project/Decorator")).toEqual(["ReplaceApiLambdaFnHandlers.js"]);
        expect(fileNames(config, "Api/AfterBuild")).toEqual([
            "CopyPgModulesOnlyAfterApiBuild.js",
            "CopySupabaseCaAfterApiBuild.js"
        ]);
    });

    it("adds its connection errors' extension, the Postgres CMS storage and the ACO folder catalog to the api", async () => {
        const config = await renderAwsConfig(<Supabase {...PARAMS} />);

        expect(fileNames(config, "Api/Extension")).toEqual([
            "SupabaseConnectionErrors.js",
            "HeadlessCmsPgExtension.js",
            "AcoPgExtension.js"
        ]);
    });

    it("gives the api app an external database with the web function's pool", async () => {
        const defaults = toProjectConfig(await renderAwsConfig(<Supabase {...PARAMS} />));
        const custom = toProjectConfig(
            await renderAwsConfig(<Supabase {...PARAMS} poolSize={4} />)
        );

        expect(PostgresDatabaseConfig.fromExtension(defaults)).toEqual(EXTERNAL_POSTGRES);
        expect(PostgresDatabaseConfig.fromExtension(custom)).toEqual(
            new ExternalPostgresConfig({ storageFamily: "Supabase Postgres", poolSize: 4 })
        );
        expect(DefaultStorage.fromProjectConfig(defaults).family).toBe("Supabase Postgres");
    });

    it("gives its own Pulumi its settings, with the defaults filled in", async () => {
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

        expect(SupabaseConfig.fromProjectConfig(toProjectConfig(defaults))).toMatchObject({
            poolerHost: POOLER,
            projectRef: REF,
            database: "postgres",
            appRole: "webiny_app",
            appPassword: APP_PASSWORD,
            migratorRole: "webiny_migrator",
            migratorPassword: MIGRATOR_PASSWORD,
            poolSize: 8
        });
        const customConfig = SupabaseConfig.fromProjectConfig(toProjectConfig(custom))!;
        expect(customConfig).toMatchObject({
            database: "webiny",
            appRole: "cms_app",
            migratorRole: "cms_owner",
            poolSize: 4
        });
        expect(customConfig.poolerUser("cms_app")).toBe(`cms_app.${REF}`);
        expect(SupabaseConfig.fromProjectConfig(toProjectConfig({}))).toBeUndefined();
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

describe("deploy core with <Infra.Core.Supabase />", () => {
    const SUPABASE_EXTENSION: [unknown, ExtensionParams] = [SUPABASE_EXTENSION_TYPE, PARAMS];

    const validate = (extensions: Array<[unknown, ExtensionParams]>) => {
        return new ValidateSupabaseBeforeCoreDeployImpl(
            getProjectConfigService(extensions)
        ).execute();
    };

    it("passes without a VPC", async () => {
        await expect(validate([SUPABASE_EXTENSION])).resolves.toBeUndefined();
    });

    it("adds no Aurora cluster or RDS Proxy to the core app", async () => {
        const config = toProjectConfig(
            await (async () => {
                const restore = useHostingType("aws");
                try {
                    return await renderAwsConfig(<Supabase {...PARAMS} />);
                } finally {
                    restore();
                }
            })()
        );
        const added: unknown[] = [];
        const app = {
            env: { isProduction: true },
            addModule: (def: unknown) => added.push(def),
            addOutputs: (outputs: unknown) => added.push(outputs),
            getModule: () => undefined
        };

        await new AddCorePostgresImpl({ execute: async () => config } as never).execute(
            app as never
        );

        expect(added).toEqual([]);
    });

    it("stops with <Infra.Core.AuroraPostgres /> as well", async () => {
        const result = await failure(() =>
            validate([SUPABASE_EXTENSION, [AuroraPostgresCluster, {}]])
        );
        expect(result.reason).toBe("Cannot deploy Supabase and Aurora Postgres together.");
    });

    it("stops with OpenSearch or blue-green deployments, which are DynamoDB-only", async () => {
        const openSearch = await failure(() =>
            validate([SUPABASE_EXTENSION, [PulumiOpenSearch, { enabled: true }]])
        );
        expect(openSearch.reason).toBe("Cannot deploy Postgres with OpenSearch enabled.");

        const blueGreen = await failure(() =>
            validate([SUPABASE_EXTENSION, [BlueGreenDeployments, { enabled: true }]])
        );
        expect(blueGreen.reason).toBe("Cannot deploy Postgres with blue-green deployments.");
    });

    it("passes with an Aurora tenant storage next to it", async () => {
        await validate([
            SUPABASE_EXTENSION,
            [TenantStorageAuroraPostgres, { id: "pg-eu", label: "EU" }]
        ]);
    });
});

const PLAIN_LAMBDAS = ["background-task", "fm-download", "graphql", "graphql-stream"];

describe("the API's functions on <Infra.Core.Supabase />", () => {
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

    it("get no database env from the api app alone", async () => {
        const envs = await createApiApp(EXTERNAL_POSTGRES).functionEnvs();

        for (const [name, env] of Object.entries(envs)) {
            const pgNames = Object.keys(env).filter(key => key.startsWith("WEBINY_PG_"));
            expect(pgNames, name).toEqual(name === "graphql-web" ? ["WEBINY_PG_POOL_MAX"] : []);
            expect(env, name).not.toHaveProperty("NODE_EXTRA_CA_CERTS");
        }
    });

    it("connect through the transaction pooler as the app role, verifying TLS with the Supabase CA", async () => {
        const envs = await createSupabaseApi().functionEnvs();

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
        const api = createSupabaseApi();
        api.create();
        const secrets = api.resources.filter(
            resource => resource.type === aws.secretsmanager.Secret
        );
        expect(secrets.map(secret => secret.name).sort()).toEqual([
            "supabase-app-pg",
            "supabase-migrator-pg"
        ]);

        const stored = async (name: string) => {
            const version = api.one(aws.secretsmanager.SecretVersion, name);
            expect(await resolve(version.raw.secretId)).toBe(
                await resolve(api.one(aws.secretsmanager.Secret, name).output.id)
            );
            const secretString = version.raw.secretString as pulumi.Output<string>;
            // Encrypted in the Pulumi state.
            expect(await pulumi.isSecret(secretString), name).toBe(true);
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
                name => api.one(aws.secretsmanager.Secret, name).raw.recoveryWindowInDays
            );

        expect(recovery(createSupabaseApi())).toEqual([0, 0]);
        expect(recovery(createSupabaseApi(SUPABASE, { isProduction: true }))).toEqual([7, 7]);
    });

    it("give the schema setup the session pooler as the migrator role, which no other function gets", async () => {
        const envs = await createSupabaseApi().functionEnvs();

        expect(envs["schema-setup"]).toMatchObject({ ...API_ENV, ...SETUP_ENV });
        expect(envs["schema-setup"].WEBINY_PG_SETUP_PORT).not.toBe(envs.graphql.WEBINY_PG_PORT);
        expect(envs["schema-setup"].WEBINY_PG_SETUP_USER).not.toBe(envs.graphql.WEBINY_PG_USER);

        for (const [name, env] of Object.entries(envs)) {
            if (name === "schema-setup") {
                continue;
            }
            const setupNames = Object.keys(env).filter(key => key.startsWith("WEBINY_PG_SETUP"));
            expect(setupNames, name).toEqual([]);
        }
    });

    it("get no env variable for the connection type, which is a build param", async () => {
        const envs = await createSupabaseApi().functionEnvs();
        const pgNames = (name: string) =>
            Object.keys(envs[name])
                .filter(key => key.startsWith("WEBINY_PG_"))
                .sort();

        // Exactly the connection settings: the storage's type (`SqlConnectionType/default`) is a
        // build param written into the API's code, so it takes no space in the 4 KB env.
        expect(pgNames("graphql")).toEqual(Object.keys(API_ENV).sort());
        expect(pgNames("graphql-web")).toEqual(
            [...Object.keys(API_ENV), "WEBINY_PG_POOL_MAX"].sort()
        );
        expect(pgNames("schema-setup")).toEqual(
            [...Object.keys(API_ENV), ...Object.keys(SETUP_ENV)].sort()
        );
        for (const [name, env] of Object.entries(envs)) {
            expect(
                Object.keys(env).filter(key => /CONNECTION_TYPE/i.test(key)),
                name
            ).toEqual([]);
        }
    });

    it("keep a pool of 8 in the web function and 1 in the plain Lambda functions", async () => {
        const envs = await createSupabaseApi().functionEnvs();
        const custom = await createSupabaseApi(
            SupabaseConfig.fromParams({ ...PARAMS, poolSize: 4 })
        ).functionEnvs();

        expect(envs["graphql-web"].WEBINY_PG_POOL_MAX).toBe("8");
        expect(custom["graphql-web"].WEBINY_PG_POOL_MAX).toBe("4");
        for (const name of PLAIN_LAMBDAS) {
            expect(envs[name], name).not.toHaveProperty("WEBINY_PG_POOL_MAX");
        }
    });

    it("let one web function environment serve as many requests at once as its pool has connections", async () => {
        const concurrency = async (params: typeof PARAMS & { poolSize?: number }) => {
            // The database the deploy reads from the rendered config, as `createApiPulumiApp` does.
            const restore = useHostingType("aws");
            const rendered = await renderAwsConfig(<Supabase {...params} />).finally(restore);
            const postgres = PostgresDatabaseConfig.fromExtension(toProjectConfig(rendered));
            expect(postgres?.isExternal()).toBe(true);
            const api = createApiApp(postgres as ExternalPostgresConfig);
            const revision = api.one(aws.lambdaweb.FunctionRevision, "graphql-web-revision");
            return revision.raw.serviceConfig.maxConcurrencyPerEnvironment;
        };

        await expect(concurrency(PARAMS)).resolves.toBe(8);
        await expect(concurrency({ ...PARAMS, poolSize: 4 })).resolves.toBe(4);
    });

    it("let the shared API role read only the app's secret", async () => {
        const api = createSupabaseApi();
        api.create();
        const policy = api.one(aws.iam.RolePolicy, "supabase-api-pg-secret");

        expect(await resolve(policy.raw.role)).toBe(
            await resolve(api.one(aws.iam.Role, "api-lambda-role").output.id)
        );
        expect(JSON.parse(await resolve(policy.raw.policy as pulumi.Output<string>))).toEqual(
            createPostgresSecretPolicy([APP_SECRET])
        );
        // No policy for cluster secrets: there are none.
        expect(api.resources.filter(resource => resource.name === "api-lambda-pg-secret")).toEqual(
            []
        );
    });

    it("run the schema setup with its own role, the only one that can read the migrator's secret", async () => {
        const api = createSupabaseApi();
        api.create();
        const graphqlRole = api.one(aws.iam.Role, "api-lambda-role");
        const setupRole = api.one(aws.iam.Role, "supabase-schema-setup-role");
        const setupSecret = api.one(aws.iam.RolePolicy, "supabase-schema-setup-pg-secret");

        expect(await resolve(setupSecret.raw.role)).toBe(await resolve(setupRole.output.id));
        expect(JSON.parse(await resolve(setupSecret.raw.policy as pulumi.Output<string>))).toEqual(
            createPostgresSecretPolicy([APP_SECRET, MIGRATOR_SECRET])
        );

        // The GraphQL function's policy, as the API role has.
        const attachment = (name: string) => api.one(aws.iam.RolePolicyAttachment, name);
        expect(await resolve(attachment("supabase-schema-setup-role-policy").raw.policyArn)).toBe(
            await resolve(attachment("api-lambda-role-policy").raw.policyArn)
        );

        const setupRoleArn = await resolve(setupRole.output.arn);
        for (const fn of api.resources.filter(resource => resource.type === aws.lambda.Function)) {
            const roleArn = await resolve(fn.raw.role);
            if (fn.name === "schema-setup") {
                expect(roleArn).toBe(setupRoleArn);
            } else {
                expect(roleArn, fn.name).not.toBe(setupRoleArn);
            }
        }
        expect(await resolve(api.one(aws.lambda.Function, "graphql").raw.role)).toBe(
            await resolve(graphqlRole.output.arn)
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
        const { resources } = createSupabaseApi();

        const unwanted = resources.filter(resource =>
            [aws.rds.Cluster, aws.rds.Proxy, aws.ec2.Vpc, aws.ec2.SecurityGroup].includes(
                resource.type as never
            )
        );
        expect(unwanted).toEqual([]);
    });

    it("are connected by the package's ApiPulumi only when the project has <Infra.Core.Supabase />", async () => {
        const run = async (extensions: Array<[unknown, ExtensionParams]>) => {
            const api = createApiApp(EXTERNAL_POSTGRES);
            const handler = new SupabaseApiPulumiImpl(getProjectConfigService(extensions));
            await handler.execute(api.app);
            return api.resources.filter(resource => resource.type === aws.secretsmanager.Secret);
        };

        expect(await run([])).toEqual([]);
        expect(await run([[SUPABASE_EXTENSION_TYPE, PARAMS]])).toHaveLength(2);
    });
});

describe("the api build with <Infra.Core.Supabase />", () => {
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

describe("watching the API with <Infra.Core.Supabase />", () => {
    const sdkParams = {
        get: () => ({ env: "dev" })
    } as unknown as ProjectSdkParamsService.Interface;

    it("verifies the pooler with the package's CA, in the default storage's settings and every Supabase storage's entry", async () => {
        const watchLocalFiles = new DefaultWatchLocalFilesService();
        const hook: ApiBeforeWatch.Interface = new UseLocalSupabaseCaInApiWatchImpl(
            watchLocalFiles
        );
        await hook.execute({ app: "api" } as ApiBeforeWatch.Params);

        // What a deployed function has: the CA path in its code, as SupabaseConfig sets it, in its env
        // and in the storages' secret.
        const deployed = SupabaseConfig.fromParams({ ...PARAMS }).toLambdaEnv("app.arn");
        expect(deployed.WEBINY_PG_SSL_CA).toBe(LAMBDA_SUPABASE_CA);
        const storage = SupabaseTenantStorage.fromParams({
            ...PARAMS,
            id: "s1",
            label: "S1",
            schema: "webiny_s1"
        }).toEntry("s1-app.arn", "s1-migrator.arn");
        const storages = JSON.stringify([storage]);

        const secretReader = {
            read: async () => storages
        } as unknown as TenantStoragesSecretReader;
        const local = await new LocalInvocationEnv(watchLocalFiles, secretReader).fromDeployed({
            WEBINY_PG_SSL_CA: deployed.WEBINY_PG_SSL_CA as string,
            WEBINY_TENANT_STORAGES_SECRET_ARN: "tenant-storages.arn",
            WEBINY_TENANT_STORAGES_SECRET_VERSION: "version-1"
        });

        expect(local.WEBINY_PG_SSL_CA).toBe(SUPABASE_CA_SOURCE);
        expect(JSON.parse(local.WEBINY_TENANT_STORAGES)[0].connection.WEBINY_PG_SSL_CA).toBe(
            SUPABASE_CA_SOURCE
        );
        // And the file is there, so the local invocation's TLS setup can read it.
        expect(fs.existsSync(local.WEBINY_PG_SSL_CA)).toBe(true);
    });

    it("isn't refused by the Aurora check, which leaves an external database to its provider", async () => {
        const config = toProjectConfig({
            "Infra/ExternalPostgres": { storageFamily: "Supabase Postgres", poolSize: 8 }
        });
        const hook = new RefuseApiWatchWithPostgresImpl(
            { execute: async () => config } as unknown as GetProjectConfigService.Interface,
            sdkParams
        );

        await expect(hook.execute()).resolves.toBeUndefined();
    });
});
