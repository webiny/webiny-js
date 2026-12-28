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
import type { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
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
import { Supabase } from "~/Supabase.js";
import { TenantStorageSupabase } from "~/TenantStorageSupabase.js";
import {
    SUPABASE_STORAGE_FAMILY,
    SUPABASE_TENANT_STORAGE_EXTENSION_TYPE,
    supabaseParamsSchema,
    tenantStorageSupabaseParamsSchema
} from "~/params.js";
import { SupabaseConfig, SupabaseTenantStorage } from "~/infra/SupabaseConfig.js";
import { addSupabaseToApi } from "~/infra/SupabaseApiPulumi.js";
import { ValidateSupabaseBeforeCoreDeployImpl } from "~/infra/ValidateSupabaseBeforeCoreDeploy.js";
import { renderAwsConfig, toProjectConfig, useHostingType } from "./helpers/renderAwsConfig.js";
import { createApiApp, resolve } from "./helpers/createApiApp.js";

/**
 * `<Infra.Core.TenantStorage.Supabase>`: an extra storage tenants can be placed on, in a Supabase
 * database, next to any default storage. Each storage has a role pair and a schema of its own, so
 * one Supabase project can hold the default storage and a tenant storage (`schema`, default
 * `webiny`).
 */

const POOLER = "aws-0-eu-west-1.pooler.supabase.com";
const REF = "abcdefghijklmnopqrst";
const COMPONENT = "<Infra.Core.TenantStorage.Supabase>";

const DEFAULT_PARAMS = {
    poolerHost: POOLER,
    projectRef: REF,
    appPassword: "default-app-password",
    migratorPassword: "default-migrator-password"
};

/* The storage on the same project as the default, in a schema and with roles of its own. */
const S1_PARAMS = {
    id: "s1",
    label: "Supabase S1",
    poolerHost: POOLER,
    projectRef: REF,
    schema: "webiny_s1",
    appRole: "webiny_s1_app",
    appPassword: "s1-app-password",
    migratorRole: "webiny_s1_migrator",
    migratorPassword: "s1-migrator-password"
};

const S1 = SupabaseTenantStorage.fromParams(S1_PARAMS);

/* S1's entry in the tenant storages' secret, with the secrets the stand-in app names. */
const S1_ENTRY = {
    id: "s1",
    label: "Supabase S1",
    retired: false,
    type: "postgres",
    connection: {
        WEBINY_PG_HOST: POOLER,
        WEBINY_PG_PORT: "6543",
        WEBINY_PG_DATABASE: "postgres",
        WEBINY_PG_USER: `webiny_s1_app.${REF}`,
        WEBINY_PG_SECRET_ARN: "storage-s1-supabase-app-pg.arn",
        WEBINY_PG_SSL: "true",
        WEBINY_PG_SSL_CA: "/var/task/supabase-ca.pem",
        WEBINY_PG_SCHEMA: "webiny_s1",
        WEBINY_PG_SETUP_PORT: "5432",
        WEBINY_PG_SETUP_USER: `webiny_s1_migrator.${REF}`,
        WEBINY_PG_SETUP_SECRET_ARN: "storage-s1-supabase-migrator-pg.arn"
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

const SUPABASE_POSTGRES = new ExternalPostgresConfig({
    storageFamily: "Supabase Postgres",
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

const policyResources = (policy: string): string[] => {
    return (JSON.parse(policy) as { Statement: Array<{ Resource: string[] }> }).Statement.flatMap(
        statement => statement.Resource
    );
};

describe("<Infra.Core.TenantStorage.Supabase>", () => {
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
        it("declares an external storage named Supabase, which the deploy's shared parts count", async () => {
            const config = await render(<TenantStorageSupabase {...S1_PARAMS} />);

            const [declared] = config.extensionsByType(ExternalTenantStorage).map(e => e.params);
            expect(declared).toMatchObject({
                id: "s1",
                label: "Supabase S1",
                family: "Supabase Postgres",
                component: COMPONENT
            });
            expect(hasTenantStorages(config)).toBe(true);
            expect(SupabaseTenantStorage.allFromProjectConfig(config)).toEqual([S1]);
        });

        it("passes `default` on when it's set", async () => {
            const config = await render(<TenantStorageSupabase {...S1_PARAMS} default />);
            const [declared] = config.extensionsByType(ExternalTenantStorage).map(e => e.params);
            expect(declared).toMatchObject({ id: "s1", default: true });
        });

        it("brings its own pool size when it's the default storage, and none next to one", async () => {
            const poolSizes = async (element: React.ReactElement) => {
                const config = await render(element);
                return config.extensionsByType(ExternalTenantStorage).map(e => e.params.poolSize);
            };
            expect(await poolSizes(<TenantStorageSupabase {...S1_PARAMS} default />)).toEqual([8]);
            expect(await poolSizes(<TenantStorageSupabase {...S1_PARAMS} />)).toEqual([undefined]);
        });

        it("registers its definition and the package's deploy steps, with the Postgres CMS and folders", async () => {
            const config = await renderAwsConfig(<TenantStorageSupabase {...S1_PARAMS} />);
            const types = Object.keys(config);
            expect(types).toEqual(
                expect.arrayContaining([
                    SUPABASE_TENANT_STORAGE_EXTENSION_TYPE,
                    "Project/HeadlessCmsPg",
                    "Project/AcoPg"
                ])
            );
            const srcs = (type: string) =>
                [config[type]].flat().map((hook: { src: string }) => hook.src.split("/").pop());
            expect(srcs("Core/BeforeDeploy")).toContain("ValidateSupabaseBeforeCoreDeploy.js");
            expect(srcs("Api/Pulumi")).toContain("SupabaseApiPulumi.js");
            expect(srcs("Api/AfterBuild")).toContain("CopySupabaseCaAfterApiBuild.js");
            // A storage changes nothing about the default storage: no external Postgres default.
            expect(config["Infra/ExternalPostgres"]).toBeUndefined();
        });

        it("fails to read its settings if its definition isn't registered", async () => {
            const config = await renderAwsConfig(<TenantStorageSupabase {...S1_PARAMS} />);
            delete config["Project/ExtensionDefinitions"];
            expect(() =>
                SupabaseTenantStorage.allFromProjectConfig(toProjectConfig(config))
            ).toThrow(SUPABASE_TENANT_STORAGE_EXTENSION_TYPE);
        });

        it("takes the identity of every storage, and refuses an id it can't have", () => {
            const valid = (params: Record<string, unknown>) =>
                tenantStorageSupabaseParamsSchema.safeParse({ ...S1_PARAMS, ...params }).success;
            expect(valid({})).toBe(true);
            expect(valid({ retired: true })).toBe(true);
            expect(valid({ label: undefined })).toBe(false);
            expect(valid({ poolSize: 4 })).toBe(true); // Not its own: ignored.
        });
    });

    describe("the schema", () => {
        it("is optional on both components and defaults to webiny", () => {
            expect(supabaseParamsSchema.safeParse(DEFAULT_PARAMS).success).toBe(true);
            const { schema: _schema, ...withoutSchema } = S1_PARAMS;
            expect(tenantStorageSupabaseParamsSchema.safeParse(withoutSchema).success).toBe(true);

            expect(SupabaseConfig.fromParams(DEFAULT_PARAMS).schema).toBe("webiny");
            expect(SupabaseTenantStorage.fromParams(withoutSchema).database.schema).toBe("webiny");
        });

        it("must be a lowercase Postgres schema name", () => {
            for (const schema of ["Webiny", "webiny-s1", "1webiny", "webiny s1", ""]) {
                expect(
                    supabaseParamsSchema.safeParse({ ...DEFAULT_PARAMS, schema }).success,
                    schema
                ).toBe(false);
            }
        });

        it("is the search_path every connection of the default and of a storage sends", async () => {
            const custom = SupabaseConfig.fromParams({ ...DEFAULT_PARAMS, schema: "acme" });
            expect(custom.toLambdaEnv("arn")).toMatchObject({ WEBINY_PG_SCHEMA: "acme" });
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
            process.env.AWS_REGION = process.env.AWS_REGION || "eu-west-1";
        });

        afterAll(() => {
            if (restoreRegion === undefined) {
                delete process.env.AWS_REGION;
            }
        });

        /* The api app with the given default and its extra storages, and the package's Pulumi. */
        const deploy = (params: {
            default: "dynamodb" | "aurora" | "supabase";
            storages?: SupabaseTenantStorage[];
            auroraStorages?: Array<typeof AURORA_STORAGE_OUTPUT>;
        }) => {
            const auroraStorages = params.auroraStorages ?? [];
            const aurora = params.default === "aurora";
            const api = createApiApp(
                aurora
                    ? AuroraPostgresConfig.fromParams({})
                    : params.default === "supabase"
                      ? SUPABASE_POSTGRES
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
            const supabase =
                params.default === "supabase"
                    ? SupabaseConfig.fromParams(DEFAULT_PARAMS)
                    : undefined;
            addSupabaseToApi(api.app, supabase, params.storages ?? [S1]);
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
            }
        });

        it("marks its entry with `default` when it's the default storage", async () => {
            const storages = [SupabaseTenantStorage.fromParams({ ...S1_PARAMS, default: true })];
            const api = deploy({ default: "dynamodb", storages });
            api.create();
            expect(await api.storageEntries()).toEqual([{ ...S1_ENTRY, default: true }]);
        });

        it("gives the functions the same env with 1 storage and with 5", async () => {
            const storages = Array.from({ length: 5 }, (_, index) =>
                SupabaseTenantStorage.fromParams({ ...S1_PARAMS, id: `s${index}` })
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

        it("keeps every password out of the env and the storages' list", async () => {
            const api = deploy({ default: "supabase" });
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
        });

        it("stores the storage's passwords in two secrets of its own, as its roles' pooler users", async () => {
            const api = deploy({ default: "dynamodb" });
            api.create();
            const secrets = api.resources.filter(
                r => r.type === aws.secretsmanager.Secret && r.name !== "tenant-storages"
            );
            expect(secrets.map(secret => secret.name)).toEqual([
                "storage-s1-supabase-app-pg",
                "storage-s1-supabase-migrator-pg"
            ]);
            expect(secrets[0].raw.description).toBe(
                `The Supabase password of the role the API runs as of the tenant storage "s1" (webiny_s1_app).`
            );
            const version = api.one(
                aws.secretsmanager.SecretVersion,
                "storage-s1-supabase-migrator-pg"
            );
            expect(JSON.parse(await resolve(version.raw.secretString))).toEqual({
                username: `webiny_s1_migrator.${REF}`,
                password: "s1-migrator-password"
            });
        });

        it("lets the API role read only the app roles' secrets, and only the schema setup's role the migrators'", async () => {
            const api = deploy({ default: "supabase" });
            api.create();

            expect(await policyOf(api, "supabase-api-pg-secret")).toEqual([
                "supabase-app-pg.arn",
                "storage-s1-supabase-app-pg.arn"
            ]);
            // The storages' connections, which both read.
            expect(await policyOf(api, "api-lambda-pg-secret")).toEqual(["tenant-storages.arn"]);
            expect(await policyOf(api, "supabase-schema-setup-cluster-secrets")).toEqual([
                "tenant-storages.arn"
            ]);
            expect(await policyOf(api, "supabase-schema-setup-pg-secret")).toEqual([
                "supabase-app-pg.arn",
                "storage-s1-supabase-app-pg.arn",
                "supabase-migrator-pg.arn",
                "storage-s1-supabase-migrator-pg.arn"
            ]);
            const setup = api.one(aws.lambda.Function, "schema-setup");
            expect(await resolve(setup.raw.role)).toBe("supabase-schema-setup-role.arn");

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
                    "supabase-schema-setup-pg-secret",
                    "storage-s1-supabase-app-pg",
                    "storage-s1-supabase-migrator-pg"
                ])
            );
        });

        it("works next to a Supabase default in the same project, each in its own schema", async () => {
            const api = deploy({ default: "supabase" });
            const envs = await api.functionEnvs();
            expect(await api.storageEntries()).toEqual([S1_ENTRY]);
            for (const name of CONNECTING_FUNCTIONS) {
                expect(envs[name], name).toMatchObject({
                    WEBINY_PG_USER: `webiny_app.${REF}`,
                    WEBINY_PG_SCHEMA: "webiny"
                });
            }
            // Only the schema setup gets the default's migrator; a storage's is in its entry.
            expect(envs["schema-setup"].WEBINY_PG_SETUP_USER).toBe(`webiny_migrator.${REF}`);
            expect(envs.graphql.WEBINY_PG_SETUP_USER).toBeUndefined();
        });

        it("works next to an Aurora default: the setup's own role can still read the cluster's secret", async () => {
            const api = deploy({ default: "aurora" });
            const envs = await api.functionEnvs();
            expect(envs.graphql.WEBINY_PG_HOST).toBe("default.writer");
            expect(await api.storageEntries()).toEqual([S1_ENTRY]);

            expect(await policyOf(api, "supabase-schema-setup-cluster-secrets")).toEqual([
                "default-cluster-secret",
                "tenant-storages.arn"
            ]);
        });

        it("lets an Aurora storage sit next to a Supabase default, the core's entry first", async () => {
            const api = deploy({
                default: "supabase",
                storages: [],
                auroraStorages: [AURORA_STORAGE_OUTPUT]
            });
            const envs = await api.functionEnvs();
            const entries = await api.storageEntries();
            expect(entries.map(entry => entry.id)).toEqual(["pg-eu"]);
            expect(envs.graphql.WEBINY_PG_USER).toBe(`webiny_app.${REF}`);
            // The schema setup, on its own role, still sets the Aurora storage's cluster up.
            expect(await policyOf(api, "supabase-schema-setup-cluster-secrets")).toEqual([
                "pg-eu-cluster-secret",
                "tenant-storages.arn"
            ]);
        });

        it("adds Supabase storages after the core's Aurora ones", async () => {
            const api = deploy({
                default: "dynamodb",
                auroraStorages: [AURORA_STORAGE_OUTPUT]
            });
            api.create();
            const entries = await api.storageEntries();
            expect(entries.map(entry => entry.id)).toEqual(["pg-eu", "s1"]);
        });

        it("creates nothing without a Supabase database", () => {
            const api = createApiApp(undefined);
            const before = api.resources.length;
            expect(addSupabaseToApi(api.app, undefined, [])).toBeUndefined();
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

            addTenantStorageClusters(app, await render(<TenantStorageSupabase {...S1_PARAMS} />));

            expect(resources).toEqual([]);
            expect(await resolve(outputs.storages as pulumi.Input<unknown>)).toEqual([
                {
                    id: "s1",
                    label: "Supabase S1",
                    retired: false,
                    family: SUPABASE_STORAGE_FAMILY,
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
            await new ValidateSupabaseBeforeCoreDeployImpl(
                getProjectConfigService(config)
            ).execute();
            return lines;
        };

        it("passes next to a Supabase default in the same project, in another schema with other roles", async () => {
            const lines = await validate(
                <>
                    <Supabase {...DEFAULT_PARAMS} />
                    <TenantStorageSupabase {...S1_PARAMS} />
                </>
            );
            expect(lines).toEqual([
                `Storages: default = Supabase Postgres (root); s1 = Supabase Postgres "Supabase S1"`
            ]);
        });

        it("passes without a VPC next to DynamoDB + OpenSearch, which only the default storage runs on", async () => {
            const config = toProjectConfig({
                ...(await renderAwsConfig(
                    <>
                        <DynamoDb />
                        <TenantStorageSupabase {...S1_PARAMS} />
                    </>
                )),
                [PulumiOpenSearch.def.type]: { enabled: true }
            });
            await new ValidateSupabaseBeforeCoreDeployImpl(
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
            ["<Infra.Core.AuroraPostgres />", <AuroraPostgres key="aurora" />]
        ])(
            "refuses a Supabase default next to %s, naming both, but allows a tenant storage",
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

                const result = await failure(() => refuse(<Supabase {...DEFAULT_PARAMS} />));
                expect(result.message).toContain(`${name} and <Infra.Core.Supabase />`);

                await refuse(<TenantStorageSupabase {...S1_PARAMS} />);
            }
        );

        it("refuses two Supabase storages in the same project and schema", async () => {
            const result = await failure(() =>
                validate(
                    <>
                        <Supabase {...DEFAULT_PARAMS} />
                        <TenantStorageSupabase
                            {...S1_PARAMS}
                            schema="webiny"
                            appRole="other_app"
                            migratorRole="other_migrator"
                        />
                    </>
                )
            );
            expect(result.message).toContain(
                `<Infra.Core.Supabase /> and ${COMPONENT} "s1" both use the schema "webiny" of the Supabase project "${REF}".`
            );
        });

        it("refuses one role pair used for two schemas", async () => {
            const { appRole: _app, migratorRole: _migrator, ...defaultRoles } = S1_PARAMS;
            const result = await failure(() =>
                validate(
                    <>
                        <Supabase {...DEFAULT_PARAMS} />
                        <TenantStorageSupabase {...defaultRoles} />
                    </>
                )
            );
            expect(result.message).toContain(
                `<Infra.Core.Supabase /> and ${COMPONENT} "s1" both use the role "webiny_app" of the Supabase project "${REF}", for different schemas.`
            );
        });

        it("lets storages in different projects use the same role names and schema", async () => {
            await validate(
                <>
                    <Supabase {...DEFAULT_PARAMS} />
                    <TenantStorageSupabase
                        id="other"
                        label="Other project"
                        poolerHost={POOLER}
                        projectRef="zyxwvutsrqponmlkjihg"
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
                        <TenantStorageSupabase {...S1_PARAMS} />
                    </>
                )
            );
            expect(result.message).toContain(
                `<Infra.Core.TenantStorage.AuroraPostgres> and ${COMPONENT} both have the id "s1".`
            );
        });

        it("refuses to remove a deployed Supabase storage that wasn't retired, as an Aurora one", async () => {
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
            await guard(<TenantStorageSupabase {...S1_PARAMS} />);
        });
    });
});
