import React from "react";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import type {
    GetProductionEnvironments,
    GetProjectConfigService,
    ProjectSdkParamsService,
    UiService
} from "@webiny/project/abstractions/index.js";
import type {
    ApiBeforeDeploy,
    CoreStackOutputService
} from "@webiny/project-extensions-aws/abstractions/index.js";
import {
    AuroraPostgres,
    DynamoDb,
    ExternalTenantStorage,
    TenantStorageAuroraPostgres,
    Vpc
} from "@webiny/project-extensions-aws/extensions/index.js";
import { PulumiOpenSearch } from "@webiny/project-extensions-aws/extensions/PulumiOpenSearch.js";
import { sealEnvVariables } from "@webiny/project-aws/pulumi/utils/lambdaEnvVariables.js";
import { ExternalPostgresConfig } from "@webiny/project-aws/pulumi/apps/extensions/ExternalPostgresConfig.js";
import { AuroraPostgresConfig } from "@webiny/project-aws/pulumi/apps/extensions/AuroraPostgresConfig.js";
import { getPostgresLambdaEnv } from "@webiny/project-aws/pulumi/apps/api/ApiSchemaSetup.js";
import { addTenantStorageClusters } from "@webiny/project-aws/extensions/ProjectAws/TenantStorages/AddTenantStorages.js";
import { ValidateTenantStoragesBeforeCoreDeployImpl } from "@webiny/project-aws/extensions/ProjectAws/TenantStorages/ValidateTenantStoragesBeforeCoreDeploy.js";
import { EnsureStoragesNotRemovedImpl } from "@webiny/project-aws/extensions/ProjectAws/TenantStorages/EnsureStoragesNotRemoved.js";
import { RefuseSecondMainStorageImpl } from "@webiny/project-aws/extensions/ProjectAws/RefuseSecondMainStorage.js";
import { hasTenantStorages } from "@webiny/project-aws/extensions/ProjectAws/TenantStorages/ApplyTenantStoragesApiEntry.js";
import type { CorePulumiApp } from "@webiny/project-aws/pulumi/apps/core/createCorePulumiApp.js";
import { Supabase } from "@webiny/supabase";
import { PlanetScale } from "~/PlanetScale.js";
import { TenantStoragePlanetScale } from "~/TenantStoragePlanetScale.js";
import {
    PLANETSCALE_EXTENSION_TYPE,
    PLANETSCALE_STORAGE_FAMILY,
    PLANETSCALE_TENANT_STORAGE_EXTENSION_TYPE,
    planetScaleParamsSchema,
    tenantStoragePlanetScaleParamsSchema
} from "~/params.js";
import { PlanetScaleConfig, PlanetScaleTenantStorage } from "~/infra/PlanetScaleConfig.js";
import { addPlanetScaleToApi } from "~/infra/PlanetScaleApiPulumi.js";
import { addSchemaSetupSecrets } from "@webiny/project-aws/pulumi/apps/api/ApiSchemaSetupRole.js";
import { ValidatePlanetScaleBeforeCoreDeployImpl } from "~/infra/ValidatePlanetScaleBeforeCoreDeploy.js";
import { ValidatePlanetScaleBeforeApiDeploy } from "~/infra/ValidatePlanetScaleBeforeApiDeploy.js";
import { renderAwsConfig, toProjectConfig, useHostingType } from "./helpers/renderAwsConfig.js";
import { createApiApp, resolve } from "./helpers/createApiApp.js";

/**
 * `<Infra.Core.TenantStorage.PlanetScale>`: an extra storage tenants can be placed on, in a
 * PlanetScale Postgres branch, next to any default storage. Each storage has a role pair and a
 * schema of its own, so one branch can hold the default storage and a tenant storage (`schema`,
 * default `webiny`).
 */

const SUPABASE_PARAMS = {
    poolerHost: "aws-0-eu-central-1.pooler.supabase.com",
    projectRef: "abcdefghijklmnopqrst",
    appPassword: "app-role-test-password",
    migratorPassword: "migrator-role-test-password"
};

const HOST = "aws-eu-central-1-2.pg.psdb.cloud";
const BRANCH = "abc123def456";
const COMPONENT = "<Infra.Core.TenantStorage.PlanetScale>";

const DEFAULT_PARAMS = {
    host: HOST,
    branchId: BRANCH,
    appPassword: "default-app-password",
    migratorPassword: "default-migrator-password"
};

/* The storage on the same branch as the default, in a schema and with roles of its own. */
const S1_PARAMS = {
    id: "s1",
    label: "PlanetScale S1",
    host: HOST,
    branchId: BRANCH,
    schema: "webiny_s1",
    appRole: "webiny_s1_app",
    appPassword: "s1-app-password",
    migratorRole: "webiny_s1_migrator",
    migratorPassword: "s1-migrator-password"
};

const S1 = PlanetScaleTenantStorage.fromParams(S1_PARAMS);

/*
 * S1's entry in the tenant storages' secret, with the secrets the stand-in app names: PgBouncer as
 * its app role, and the direct connection as its migrator for the schema setup. No CA.
 */
const S1_ENTRY = {
    id: "s1",
    label: "PlanetScale S1",
    retired: false,
    type: "postgres",
    connection: {
        WEBINY_PG_HOST: HOST,
        WEBINY_PG_PORT: "6432",
        WEBINY_PG_DATABASE: "postgres",
        WEBINY_PG_USER: `webiny_s1_app.${BRANCH}`,
        WEBINY_PG_SECRET_ARN: "storage-s1-planetscale-app-pg.arn",
        WEBINY_PG_SSL: "true",
        WEBINY_PG_SCHEMA: "webiny_s1",
        WEBINY_PG_SETUP_PORT: "5432",
        WEBINY_PG_SETUP_USER: `webiny_s1_migrator.${BRANCH}`,
        WEBINY_PG_SETUP_SECRET_ARN: "storage-s1-planetscale-migrator-pg.arn"
    }
};

/* Every function that connects to a database, with the web function under `graphql-web`. */
const CONNECTING_FUNCTIONS = [
    "background-task",
    "fm-download",
    "graphql",
    "graphql-stream",
    "graphql-web",
    "schema-setup"
];

const AURORA_OUTPUTS = {
    pgWriterHost: "default.writer",
    pgReaderHost: undefined,
    pgProxyHost: undefined,
    pgPort: 5432,
    pgDatabase: "webiny",
    pgUser: "webiny",
    pgSecretArn: "default-cluster-secret"
};

const AURORA_STORAGE_OUTPUT = {
    ...AURORA_OUTPUTS,
    id: "pg-eu",
    label: "Postgres EU",
    retired: false,
    pgWriterHost: "pg-eu.writer",
    pgSecretArn: "pg-eu-cluster-secret"
};

/* What every API function gets of the extra storages, however many there are. */
const SECRET_ENV = {
    WEBINY_TENANT_STORAGES_SECRET_ARN: "tenant-storages.arn",
    WEBINY_TENANT_STORAGES_SECRET_VERSION: "tenant-storages.versionId"
};

const PLANETSCALE_POSTGRES = new ExternalPostgresConfig({
    storageFamily: PLANETSCALE_STORAGE_FAMILY,
    poolSize: 8
});

/* GracefulError keeps the short reason as its cause and the "what to change" text as its message. */
const failure = async (check: () => unknown) => {
    try {
        await check();
    } catch (error) {
        const graceful = error as Error & { cause?: Error };
        return { reason: graceful.cause?.message ?? graceful.message, message: graceful.message };
    }
    throw new Error("Expected the check to fail, and it passed.");
};

const getProjectConfigService = (projectConfig: IProjectConfigModel) =>
    ({ execute: async () => projectConfig }) as unknown as GetProjectConfigService.Interface;

/* A project config holding the given extensions' params, keyed by extension type. */
const projectConfigWith = (extensions: Array<[string, Record<string, unknown>]>) =>
    ({
        extensionsByType: (type: unknown) =>
            extensions.filter(([ext]) => ext === type).map(([, params]) => ({ params }))
    }) as unknown as IProjectConfigModel;

const policyResources = (policy: string): string[] => {
    return (JSON.parse(policy) as { Statement: Array<{ Resource: string[] }> }).Statement.flatMap(
        statement => statement.Resource
    );
};

describe("<Infra.Core.TenantStorage.PlanetScale>", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("aws");
    });

    afterEach(() => {
        restoreHostingType();
    });

    const render = async (children: React.ReactNode) => {
        return toProjectConfig(await renderAwsConfig(children));
    };

    describe("in the config", () => {
        it("declares an external storage named PlanetScale, which the deploy's shared parts count", async () => {
            const config = await render(<TenantStoragePlanetScale {...S1_PARAMS} />);

            const [declared] = config.extensionsByType(ExternalTenantStorage).map(e => e.params);
            expect(declared).toMatchObject({
                id: "s1",
                label: "PlanetScale S1",
                family: "PlanetScale Postgres",
                component: COMPONENT
            });
            expect(declared).not.toHaveProperty("retired");
            expect(hasTenantStorages(config)).toBe(true);
            expect(PlanetScaleTenantStorage.allFromProjectConfig(config)).toEqual([S1]);
        });

        it("passes `retired` on when it's set", async () => {
            const config = await render(<TenantStoragePlanetScale {...S1_PARAMS} retired />);
            const [declared] = config.extensionsByType(ExternalTenantStorage).map(e => e.params);
            expect(declared).toMatchObject({ id: "s1", retired: true });
            expect(PlanetScaleTenantStorage.allFromProjectConfig(config)[0].retired).toBe(true);
        });

        it("passes `default` on when it's set", async () => {
            const config = await render(<TenantStoragePlanetScale {...S1_PARAMS} default />);
            const [declared] = config.extensionsByType(ExternalTenantStorage).map(e => e.params);
            expect(declared).toMatchObject({ id: "s1", default: true });
        });

        it("brings its own pool size when it's the default storage, and none next to one", async () => {
            const poolSizes = async (element: React.ReactElement) => {
                const config = await render(element);
                return config.extensionsByType(ExternalTenantStorage).map(e => e.params.poolSize);
            };
            expect(await poolSizes(<TenantStoragePlanetScale {...S1_PARAMS} default />)).toEqual([
                8
            ]);
            expect(await poolSizes(<TenantStoragePlanetScale {...S1_PARAMS} />)).toEqual([
                undefined
            ]);
        });

        it("registers its definition and the package's deploy steps, with the Postgres CMS and folders", async () => {
            const config = await renderAwsConfig(<TenantStoragePlanetScale {...S1_PARAMS} />);
            const types = Object.keys(config);
            expect(types).toEqual(
                expect.arrayContaining([
                    PLANETSCALE_TENANT_STORAGE_EXTENSION_TYPE,
                    "Project/HeadlessCmsPg",
                    "Project/AcoPg"
                ])
            );
            const srcs = (type: string) =>
                [config[type]]
                    .flat()
                    .filter(Boolean)
                    .map((hook: { src: string }) => hook.src.split("/").pop());
            expect(srcs("Core/BeforeDeploy")).toContain("ValidatePlanetScaleBeforeCoreDeploy.js");
            expect(srcs("Api/Pulumi")).toContain("PlanetScaleApiPulumi.js");
            // No CA to copy into the api bundles: PlanetScale's certificates chain to Node's roots.
            expect(srcs("Api/AfterBuild").join()).not.toMatch(/PlanetScale/);
            // A storage changes nothing about the default storage: no external Postgres default.
            expect(config["Infra/ExternalPostgres"]).toBeUndefined();
        });

        /*
         * Each component renders the package's hooks, and the project SDK registers an
         * implementation once however many extensions name it (`registerSrcExtensions`): the step
         * reads every PlanetScale database itself, so it must name the same file each time.
         */
        it("names the same deploy step from the default and every storage, so it runs once for all", async () => {
            const config = await renderAwsConfig(
                <>
                    <PlanetScale {...DEFAULT_PARAMS} />
                    <TenantStoragePlanetScale {...S1_PARAMS} />
                    <TenantStoragePlanetScale
                        {...S1_PARAMS}
                        id="s2"
                        label="PlanetScale S2"
                        schema="webiny_s2"
                        appRole="webiny_s2_app"
                        migratorRole="webiny_s2_migrator"
                    />
                </>
            );
            const pulumiSteps = [config["Api/Pulumi"]]
                .flat()
                .filter((hook: { src: string }) => hook.src.endsWith("PlanetScaleApiPulumi.js"))
                .map((hook: { src: string }) => hook.src);
            expect(pulumiSteps).toHaveLength(3);
            expect(new Set(pulumiSteps).size).toBe(1);
            expect(
                PlanetScaleTenantStorage.allFromProjectConfig(toProjectConfig(config)).map(
                    storage => storage.id
                )
            ).toEqual(["s1", "s2"]);
        });

        it("fails to read its settings if its definition isn't registered", async () => {
            const config = await renderAwsConfig(<TenantStoragePlanetScale {...S1_PARAMS} />);
            delete config["Project/ExtensionDefinitions"];
            expect(() =>
                PlanetScaleTenantStorage.allFromProjectConfig(toProjectConfig(config))
            ).toThrow(PLANETSCALE_TENANT_STORAGE_EXTENSION_TYPE);
        });

        it("takes the identity of every storage, and refuses an id it can't have", () => {
            const valid = (params: Record<string, unknown>) =>
                tenantStoragePlanetScaleParamsSchema.safeParse({ ...S1_PARAMS, ...params }).success;
            expect(valid({})).toBe(true);
            expect(valid({ retired: true })).toBe(true);
            expect(valid({ label: undefined })).toBe(false);
            expect(valid({ branchId: undefined })).toBe(false);
            expect(valid({ appPassword: "" })).toBe(false);
            expect(valid({ poolSize: 4 })).toBe(true); // Not its own: ignored.
            expect(Object.keys(tenantStoragePlanetScaleParamsSchema.shape)).not.toContain(
                "poolSize"
            );
        });
    });

    describe("the schema", () => {
        it("is optional on both components and defaults to webiny", () => {
            expect(planetScaleParamsSchema.safeParse(DEFAULT_PARAMS).success).toBe(true);
            const { schema: _schema, ...withoutSchema } = S1_PARAMS;
            expect(tenantStoragePlanetScaleParamsSchema.safeParse(withoutSchema).success).toBe(
                true
            );

            expect(PlanetScaleConfig.fromParams(DEFAULT_PARAMS).schema).toBe("webiny");
            expect(PlanetScaleTenantStorage.fromParams(withoutSchema).database.schema).toBe(
                "webiny"
            );
        });

        it("must be a lowercase Postgres schema name", () => {
            for (const schema of ["Webiny", "webiny-s1", "1webiny", "webiny s1", ""]) {
                expect(
                    tenantStoragePlanetScaleParamsSchema.safeParse({ ...S1_PARAMS, schema })
                        .success,
                    schema
                ).toBe(false);
            }
        });

        it("is the search_path every connection of the storage sends", () => {
            expect(S1.toEntry("app", "migrator").connection).toMatchObject({
                WEBINY_PG_SCHEMA: "webiny_s1"
            });
        });
    });

    describe("the api app", () => {
        let restoreRegion: string | undefined;

        beforeAll(() => {
            sealEnvVariables();
            restoreRegion = process.env.AWS_REGION;
            // The functions' env and layers read the region.
            process.env.AWS_REGION = process.env.AWS_REGION || "eu-central-1";
        });

        afterAll(() => {
            if (restoreRegion === undefined) {
                delete process.env.AWS_REGION;
            }
        });

        /* The api app with the given default and its extra storages, and the package's Pulumi. */
        const deploy = (params: {
            default: "dynamodb" | "aurora" | "planetscale";
            storages?: PlanetScaleTenantStorage[];
            auroraStorages?: Array<typeof AURORA_STORAGE_OUTPUT>;
            /*
             * Another external provider's Pulumi (Supabase's, which this package doesn't depend on),
             * run before or after this package's: it grants its secrets as every provider does.
             */
            otherProvider?: "before" | "after";
        }) => {
            const auroraStorages = params.auroraStorages ?? [];
            const aurora = params.default === "aurora";
            const api = createApiApp(
                aurora
                    ? AuroraPostgresConfig.fromParams({})
                    : params.default === "planetscale"
                      ? PLANETSCALE_POSTGRES
                      : undefined,
                {
                    graphqlEnv: aurora ? { ...getPostgresLambdaEnv(AURORA_OUTPUTS) } : {},
                    coreStorages: auroraStorages,
                    schemaSetup: {
                        postgres: aurora ? pulumi.output(AURORA_OUTPUTS) : undefined,
                        tenantStorages: auroraStorages.length
                            ? pulumi.output(auroraStorages)
                            : undefined
                    }
                }
            );
            const planetScale =
                params.default === "planetscale"
                    ? PlanetScaleConfig.fromParams(DEFAULT_PARAMS)
                    : undefined;
            const otherProvider = () =>
                addSchemaSetupSecrets(api.app, {
                    name: "supabase",
                    secretArns: ["supabase-app-pg.arn", "supabase-migrator-pg.arn"]
                });
            if (params.otherProvider === "before") {
                otherProvider();
            }
            addPlanetScaleToApi(api.app, planetScale, params.storages ?? [S1]);
            if (params.otherProvider === "after") {
                otherProvider();
            }
            return api;
        };

        const policyOf = async (api: ReturnType<typeof deploy>, name: string) => {
            return policyResources(await resolve(api.one(aws.iam.RolePolicy, name).raw.policy));
        };

        it("keeps the storage's entry, with both of its connections, in the secret every function that connects reads", async () => {
            const api = deploy({ default: "dynamodb" });
            const envs = await api.functionEnvs();
            expect(await api.storageEntries()).toEqual([S1_ENTRY]);
            for (const name of CONNECTING_FUNCTIONS) {
                expect(envs[name], name).toMatchObject(SECRET_ENV);
                expect(envs[name], name).not.toHaveProperty("WEBINY_TENANT_STORAGES");
                // The default storage stays DynamoDB: no Postgres connection of its own.
                expect(envs[name].WEBINY_PG_HOST, name).toBeUndefined();
                expect(envs[name].WEBINY_PG_SETUP_USER, name).toBeUndefined();
            }
        });

        it("marks its entry with `default` when it's the default storage", async () => {
            const storages = [PlanetScaleTenantStorage.fromParams({ ...S1_PARAMS, default: true })];
            const api = deploy({ default: "dynamodb", storages });
            api.create();
            expect(await api.storageEntries()).toEqual([{ ...S1_ENTRY, default: true }]);
        });

        it("gives the functions the same env with 1 storage and with 5", async () => {
            const storages = Array.from({ length: 5 }, (_, index) =>
                PlanetScaleTenantStorage.fromParams({ ...S1_PARAMS, id: `s${index}` })
            );
            const five = deploy({ default: "dynamodb", storages });
            const envs = await five.functionEnvs();
            expect(envs).toEqual(await deploy({ default: "dynamodb" }).functionEnvs());
            expect((await five.storageEntries()).map(entry => entry.id)).toEqual([
                "s0",
                "s1",
                "s2",
                "s3",
                "s4"
            ]);
        });

        it("keeps every password and every CA out of the env and the storages' list", async () => {
            const api = deploy({ default: "planetscale" });
            const envs = await api.functionEnvs();
            const all = JSON.stringify([envs, await api.storageEntries()]);
            for (const password of [
                S1_PARAMS.appPassword,
                S1_PARAMS.migratorPassword,
                DEFAULT_PARAMS.appPassword,
                DEFAULT_PARAMS.migratorPassword
            ]) {
                expect(all).not.toContain(password);
            }
            expect(all).not.toContain("WEBINY_PG_SSL_CA");
            expect(all).not.toContain("NODE_EXTRA_CA_CERTS");
        });

        it("stores the storage's passwords in two secrets of its own, as its roles' branch users", async () => {
            const api = deploy({ default: "dynamodb" });
            api.create();
            const secrets = api.resources.filter(
                r => r.type === aws.secretsmanager.Secret && r.name !== "tenant-storages"
            );
            expect(secrets.map(secret => secret.name)).toEqual([
                "storage-s1-planetscale-app-pg",
                "storage-s1-planetscale-migrator-pg"
            ]);
            expect(secrets[0].raw.description).toBe(
                `The PlanetScale password of the role the API runs as of the tenant storage "s1" (webiny_s1_app).`
            );
            const version = api.one(
                aws.secretsmanager.SecretVersion,
                "storage-s1-planetscale-migrator-pg"
            );
            expect(JSON.parse(await resolve(version.raw.secretString))).toEqual({
                username: `webiny_s1_migrator.${BRANCH}`,
                password: "s1-migrator-password"
            });
        });

        it("lets the API role read only the app roles' secrets, and only the schema setup's role the migrators'", async () => {
            const api = deploy({ default: "planetscale" });
            api.create();

            expect(await policyOf(api, "planetscale-api-pg-secret")).toEqual([
                "planetscale-app-pg.arn",
                "storage-s1-planetscale-app-pg.arn"
            ]);
            // The storages' connections, which both read.
            expect(await policyOf(api, "api-lambda-pg-secret")).toEqual(["tenant-storages.arn"]);
            expect(await policyOf(api, "planetscale-schema-setup-cluster-secrets")).toEqual([
                "tenant-storages.arn"
            ]);
            expect(await policyOf(api, "planetscale-schema-setup-pg-secret")).toEqual([
                "planetscale-app-pg.arn",
                "storage-s1-planetscale-app-pg.arn",
                "planetscale-migrator-pg.arn",
                "storage-s1-planetscale-migrator-pg.arn"
            ]);
            const setup = api.one(aws.lambda.Function, "schema-setup");
            expect(await resolve(setup.raw.role)).toBe("planetscale-schema-setup-role.arn");

            // The setup runs once every password is stored and readable.
            const dependsOn = api.one(aws.lambda.Invocation, "schema-setup").opts
                .dependsOn as unknown[];
            const names = api.resources
                .filter(resource => dependsOn.includes(resource.output))
                .map(resource => resource.name);
            expect(names).toEqual(
                expect.arrayContaining([
                    "api-lambda-pg-secret",
                    "tenant-storages",
                    "planetscale-schema-setup-pg-secret",
                    "storage-s1-planetscale-app-pg",
                    "storage-s1-planetscale-migrator-pg"
                ])
            );
        });

        it("gives the schema setup its own role with only a storage too: the API role can't read a migrator's password", async () => {
            const api = deploy({ default: "dynamodb" });
            api.create();
            expect(await policyOf(api, "planetscale-api-pg-secret")).toEqual([
                "storage-s1-planetscale-app-pg.arn"
            ]);
            const setup = api.one(aws.lambda.Function, "schema-setup");
            expect(await resolve(setup.raw.role)).toBe("planetscale-schema-setup-role.arn");
        });

        it("works next to a PlanetScale default on the same branch, each in its own schema", async () => {
            const api = deploy({ default: "planetscale" });
            const envs = await api.functionEnvs();
            expect(await api.storageEntries()).toEqual([S1_ENTRY]);
            for (const name of CONNECTING_FUNCTIONS) {
                expect(envs[name], name).toMatchObject({
                    WEBINY_PG_USER: `webiny_app.${BRANCH}`,
                    WEBINY_PG_SCHEMA: "webiny"
                });
            }
            // Only the schema setup gets the default's migrator; a storage's is in its entry.
            expect(envs["schema-setup"].WEBINY_PG_SETUP_USER).toBe(`webiny_migrator.${BRANCH}`);
            expect(envs.graphql.WEBINY_PG_SETUP_USER).toBeUndefined();
        });

        it("works next to an Aurora default: the setup's own role can still read the cluster's secret", async () => {
            const api = deploy({ default: "aurora" });
            const envs = await api.functionEnvs();
            expect(envs.graphql.WEBINY_PG_HOST).toBe("default.writer");
            expect(await api.storageEntries()).toEqual([S1_ENTRY]);

            expect(await policyOf(api, "planetscale-schema-setup-cluster-secrets")).toEqual([
                "default-cluster-secret",
                "tenant-storages.arn"
            ]);
        });

        it("lets an Aurora storage sit next to a PlanetScale default, the core's entry first", async () => {
            const api = deploy({
                default: "planetscale",
                storages: [],
                auroraStorages: [AURORA_STORAGE_OUTPUT]
            });
            const envs = await api.functionEnvs();
            const entries = await api.storageEntries();
            expect(entries.map(entry => entry.id)).toEqual(["pg-eu"]);
            expect(envs.graphql.WEBINY_PG_USER).toBe(`webiny_app.${BRANCH}`);
            // The schema setup, on its own role, still sets the Aurora storage's cluster up.
            expect(await policyOf(api, "planetscale-schema-setup-cluster-secrets")).toEqual([
                "pg-eu-cluster-secret",
                "tenant-storages.arn"
            ]);
        });

        it("adds PlanetScale storages after the core's Aurora ones", async () => {
            const api = deploy({
                default: "dynamodb",
                auroraStorages: [AURORA_STORAGE_OUTPUT]
            });
            api.create();
            const entries = await api.storageEntries();
            expect(entries.map(entry => entry.id)).toEqual(["pg-eu", "s1"]);
        });

        describe("with another provider's storages in the same project", () => {
            const rolesOf = (api: ReturnType<typeof deploy>) =>
                api.resources.filter(resource => resource.type === aws.iam.Role);

            it.each(["before", "after"] as const)(
                "runs the schema setup with one role that reads both providers' secrets, the other provider's Pulumi running %s",
                async order => {
                    const api = deploy({ default: "planetscale", otherProvider: order });
                    api.create();

                    // One role for the setup, named by the provider that asked for it first.
                    const first = order === "before" ? "supabase" : "planetscale";
                    const setupRoles = rolesOf(api).filter(role =>
                        role.name.endsWith("-schema-setup-role")
                    );
                    expect(setupRoles.map(role => role.name)).toEqual([
                        `${first}-schema-setup-role`
                    ]);
                    const setupRole = setupRoles[0];
                    const setup = api.one(aws.lambda.Function, "schema-setup");
                    expect(await resolve(setup.raw.role)).toBe(await resolve(setupRole.output.arn));

                    // Each provider's secrets, on that one role.
                    for (const name of [
                        "planetscale-schema-setup-pg-secret",
                        "supabase-schema-setup-pg-secret"
                    ]) {
                        const policy = api.one(aws.iam.RolePolicy, name);
                        expect(await resolve(policy.raw.role), name).toBe(
                            await resolve(setupRole.output.id)
                        );
                    }
                    expect(await policyOf(api, "planetscale-schema-setup-pg-secret")).toEqual([
                        "planetscale-app-pg.arn",
                        "storage-s1-planetscale-app-pg.arn",
                        "planetscale-migrator-pg.arn",
                        "storage-s1-planetscale-migrator-pg.arn"
                    ]);
                    expect(await policyOf(api, "supabase-schema-setup-pg-secret")).toEqual([
                        "supabase-app-pg.arn",
                        "supabase-migrator-pg.arn"
                    ]);

                    // The setup runs once both providers' policies are in place.
                    const dependsOn = api.one(aws.lambda.Invocation, "schema-setup").opts
                        .dependsOn as unknown[];
                    for (const name of [
                        "planetscale-schema-setup-pg-secret",
                        "supabase-schema-setup-pg-secret"
                    ]) {
                        expect(dependsOn, name).toContain(api.one(aws.iam.RolePolicy, name).output);
                    }
                }
            );

            it("grants the Aurora clusters' secrets once, to the shared role", async () => {
                const api = deploy({
                    default: "dynamodb",
                    auroraStorages: [AURORA_STORAGE_OUTPUT],
                    otherProvider: "before"
                });
                api.create();
                const clusterPolicies = api.resources.filter(resource =>
                    resource.name.endsWith("-schema-setup-cluster-secrets")
                );
                expect(clusterPolicies.map(policy => policy.name)).toEqual([
                    "supabase-schema-setup-cluster-secrets"
                ]);
                expect(await policyOf(api, "supabase-schema-setup-cluster-secrets")).toEqual([
                    "pg-eu-cluster-secret",
                    "tenant-storages.arn"
                ]);
                expect(await resolve(clusterPolicies[0].raw.role)).toBe(
                    await resolve(api.one(aws.iam.Role, "supabase-schema-setup-role").output.id)
                );
            });

            it("creates the same role resources as before without another provider", () => {
                const api = deploy({ default: "aurora" });
                expect(
                    api.resources
                        .filter(resource => resource.name.includes("schema-setup"))
                        .filter(resource => resource.type !== aws.lambda.Function)
                        .filter(resource => resource.type !== aws.lambda.Invocation)
                        .map(resource => resource.name)
                        .sort()
                ).toEqual([
                    "planetscale-schema-setup-cluster-secrets",
                    "planetscale-schema-setup-pg-secret",
                    "planetscale-schema-setup-role",
                    "planetscale-schema-setup-role-default-execution-role",
                    "planetscale-schema-setup-role-policy"
                ]);
            });
        });

        it("creates nothing without a PlanetScale database", () => {
            const api = createApiApp(undefined);
            const before = api.resources.length;
            expect(addPlanetScaleToApi(api.app, undefined, [])).toBeUndefined();
            expect(api.resources.length).toBe(before);
        });
    });

    describe("the core app", () => {
        it("adds nothing for it, and records it for the removal guard", async () => {
            const resources: unknown[] = [];
            const outputs: Record<string, unknown> = {};
            const app = {
                env: { isProduction: false },
                addResource: (type: unknown) => resources.push(type),
                addOutputs: (values: Record<string, unknown>) => Object.assign(outputs, values)
            } as unknown as CorePulumiApp;

            addTenantStorageClusters(
                app,
                await render(<TenantStoragePlanetScale {...S1_PARAMS} />)
            );

            expect(resources).toEqual([]);
            expect(await resolve(outputs.storages as pulumi.Input<unknown>)).toEqual([
                {
                    id: "s1",
                    label: "PlanetScale S1",
                    retired: false,
                    family: PLANETSCALE_STORAGE_FAMILY,
                    component: COMPONENT,
                    external: true
                }
            ]);
        });
    });

    describe("deploy core", () => {
        const validate = async (children: React.ReactNode) => {
            const config = await render(children);
            const lines: string[] = [];
            await new ValidateTenantStoragesBeforeCoreDeployImpl(
                getProjectConfigService(config),
                { get: () => ({ env: "dev" }) } as unknown as ProjectSdkParamsService.Interface,
                {
                    execute: async () => ["prod"]
                } as unknown as GetProductionEnvironments.Interface,
                { info: (line: string) => lines.push(line) } as unknown as UiService.Interface
            ).execute();
            await new ValidatePlanetScaleBeforeCoreDeployImpl(
                getProjectConfigService(config)
            ).execute();
            return lines;
        };

        it("passes next to a PlanetScale default on the same branch, in another schema with other roles", async () => {
            const lines = await validate(
                <>
                    <PlanetScale {...DEFAULT_PARAMS} />
                    <TenantStoragePlanetScale {...S1_PARAMS} />
                </>
            );
            expect(lines).toEqual([
                `Storages: default = PlanetScale Postgres (root); s1 = PlanetScale Postgres "PlanetScale S1"`
            ]);
        });

        it("passes next to a DynamoDB default", async () => {
            const lines = await validate(
                <>
                    <DynamoDb />
                    <TenantStoragePlanetScale {...S1_PARAMS} />
                </>
            );
            expect(lines).toEqual([
                `Storages: default = DynamoDB (root); s1 = PlanetScale Postgres "PlanetScale S1"`
            ]);
        });

        it("passes without a VPC next to DynamoDB + OpenSearch, which only the default storage runs on", async () => {
            const config = toProjectConfig({
                ...(await renderAwsConfig(
                    <>
                        <DynamoDb />
                        <TenantStoragePlanetScale {...S1_PARAMS} />
                    </>
                )),
                [PulumiOpenSearch.def.type]: { enabled: true }
            });
            await new ValidatePlanetScaleBeforeCoreDeployImpl(
                getProjectConfigService(config)
            ).execute();
        });

        it.each([
            [
                "<Infra.Core.DynamoDb />",
                <React.Fragment key="ddb">
                    <DynamoDb />
                </React.Fragment>
            ],
            ["<Infra.Core.AuroraPostgres />", <AuroraPostgres key="aurora" />],
            ["<Infra.Core.Supabase />", <Supabase key="supabase" {...SUPABASE_PARAMS} />]
        ])(
            "refuses a PlanetScale default next to %s, naming both, but allows a tenant storage",
            async (name, mainStorage) => {
                const refuse = async (storage: React.ReactNode) => {
                    const config = await render(
                        <>
                            {mainStorage}
                            {storage}
                        </>
                    );
                    await new RefuseSecondMainStorageImpl(
                        getProjectConfigService(config)
                    ).execute();
                };

                const result = await failure(() => refuse(<PlanetScale {...DEFAULT_PARAMS} />));
                expect(result.message).toContain(`${name} and <Infra.Core.PlanetScale />`);

                await refuse(<TenantStoragePlanetScale {...S1_PARAMS} />);
            }
        );

        it("refuses two PlanetScale storages in the same branch and schema", async () => {
            const result = await failure(() =>
                validate(
                    <>
                        <PlanetScale {...DEFAULT_PARAMS} />
                        <TenantStoragePlanetScale
                            {...S1_PARAMS}
                            schema="webiny"
                            appRole="other_app"
                            migratorRole="other_migrator"
                        />
                    </>
                )
            );
            expect(result.message).toContain(
                `<Infra.Core.PlanetScale /> and ${COMPONENT} "s1" both use the schema "webiny" of the PlanetScale branch "${BRANCH}".`
            );
        });

        it("refuses two tenant storages in the same branch and schema, without a PlanetScale default", async () => {
            const result = await failure(() =>
                validate(
                    <>
                        <DynamoDb />
                        <TenantStoragePlanetScale {...S1_PARAMS} />
                        <TenantStoragePlanetScale
                            {...S1_PARAMS}
                            id="s2"
                            label="PlanetScale S2"
                            appRole="webiny_s2_app"
                            migratorRole="webiny_s2_migrator"
                        />
                    </>
                )
            );
            expect(result.message).toContain(
                `${COMPONENT} "s1" and ${COMPONENT} "s2" both use the schema "webiny_s1" of the PlanetScale branch "${BRANCH}".`
            );
        });

        it("refuses one role pair used for two schemas", async () => {
            const { appRole: _app, migratorRole: _migrator, ...defaultRoles } = S1_PARAMS;
            const result = await failure(() =>
                validate(
                    <>
                        <PlanetScale {...DEFAULT_PARAMS} />
                        <TenantStoragePlanetScale {...defaultRoles} />
                    </>
                )
            );
            expect(result.message).toContain(
                `<Infra.Core.PlanetScale /> and ${COMPONENT} "s1" both use the role "webiny_app" of the PlanetScale branch "${BRANCH}", for different schemas.`
            );
        });

        it("lets storages on different branches use the same role names and schema", async () => {
            await validate(
                <>
                    <PlanetScale {...DEFAULT_PARAMS} />
                    <TenantStoragePlanetScale
                        id="other"
                        label="Other branch"
                        host={HOST}
                        branchId="zyxwvu987654"
                        appPassword="x"
                        migratorPassword="y"
                    />
                </>
            );
        });

        it("refuses an id an Aurora storage has: ids are unique across both kinds", async () => {
            const result = await failure(() =>
                validate(
                    <>
                        <DynamoDb />
                        <Vpc enabled />
                        <TenantStorageAuroraPostgres id="s1" label="Aurora" />
                        <TenantStoragePlanetScale {...S1_PARAMS} />
                    </>
                )
            );
            expect(result.message).toContain(
                `<Infra.Core.TenantStorage.AuroraPostgres> and ${COMPONENT} both have the id "s1".`
            );
        });

        it("refuses to remove a deployed PlanetScale storage that wasn't retired, as an Aurora one", async () => {
            const guard = (children: React.ReactNode) =>
                render(children).then(config =>
                    new EnsureStoragesNotRemovedImpl(
                        {
                            execute: async () => ({
                                storages: [
                                    {
                                        id: "s1",
                                        retired: false,
                                        component: COMPONENT,
                                        external: true
                                    }
                                ]
                            })
                        } as unknown as CoreStackOutputService.Interface,
                        getProjectConfigService(config),
                        {
                            get: () => ({ env: "dev" })
                        } as unknown as ProjectSdkParamsService.Interface,
                        {
                            execute: async () => ["prod"]
                        } as unknown as GetProductionEnvironments.Interface,
                        { warning: () => undefined } as unknown as UiService.Interface
                    ).execute()
                );

            const result = await failure(() => guard(<DynamoDb />));
            expect(result.reason).toBe("Storage `s1` was removed but not retired.");
            expect(result.message).toContain(`put its ${COMPONENT} back`);
            await guard(<TenantStoragePlanetScale {...S1_PARAMS} />);
        });
    });

    /*
     * A project has one default storage; tenant storages of any provider may sit next to it and next
     * to each other. The providers' schema setup shares one IAM role, so none of them is locked out.
     */
    describe("deploy core with Supabase in the same project", () => {
        const SUPABASE = ["Infra/Supabase", { projectRef: "abcdefghijklmnopqrst" }] as [
            string,
            Record<string, unknown>
        ];
        const SUPABASE_STORAGE = [
            "Infra/TenantStorage/Supabase",
            { id: "sb", label: "Supabase", projectRef: "abcdefghijklmnopqrst" }
        ] as [string, Record<string, unknown>];
        const PLANETSCALE_DEFAULT = [PLANETSCALE_EXTENSION_TYPE, DEFAULT_PARAMS] as [
            string,
            Record<string, unknown>
        ];
        const PLANETSCALE_STORAGE = [PLANETSCALE_TENANT_STORAGE_EXTENSION_TYPE, S1_PARAMS] as [
            string,
            Record<string, unknown>
        ];

        const validate = (extensions: Array<[string, Record<string, unknown>]>) =>
            new ValidatePlanetScaleBeforeCoreDeployImpl(
                getProjectConfigService(projectConfigWith(extensions))
            ).execute();

        const validateApi = (extensions: Array<[string, Record<string, unknown>]>) => {
            const Step = ValidatePlanetScaleBeforeApiDeploy as unknown as new (
                service: ReturnType<typeof getProjectConfigService>
            ) => ApiBeforeDeploy.Interface;
            return new Step(getProjectConfigService(projectConfigWith(extensions))).execute(
                {} as never
            );
        };

        const MIXES: Array<[string, Array<[string, Record<string, unknown>]>]> = [
            ["a Supabase default and a PlanetScale storage", [SUPABASE, PLANETSCALE_STORAGE]],
            [
                "a PlanetScale default and a Supabase storage",
                [PLANETSCALE_DEFAULT, SUPABASE_STORAGE]
            ],
            [
                "a PlanetScale default with a PlanetScale and a Supabase storage",
                [PLANETSCALE_DEFAULT, PLANETSCALE_STORAGE, SUPABASE_STORAGE]
            ],
            [
                "a DynamoDB default with a Supabase and a PlanetScale storage",
                [SUPABASE_STORAGE, PLANETSCALE_STORAGE]
            ]
        ];

        it.each(MIXES)("accepts %s before deploy core", async (_name, extensions) => {
            await validate(extensions);
        });

        it.each(MIXES)(
            "accepts %s before `deploy api` on its own, which runs no core step",
            async (_name, extensions) => {
                await validateApi(extensions);
            }
        );

        it("refuses nothing without a PlanetScale database", async () => {
            await validate([SUPABASE, SUPABASE_STORAGE]);
        });
    });
});
