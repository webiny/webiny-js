import React from "react";
import path from "path";
import fs from "fs";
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
import { DatabaseSetup } from "@webiny/project/extensions/index.js";
import { AuroraPostgresCluster } from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/ExternalPostgres.js";
import { PulumiOpenSearch } from "@webiny/project-extensions-aws/extensions/PulumiOpenSearch.js";
import { BlueGreenDeployments } from "@webiny/project-extensions-aws/extensions/BlueGreenDeployments.js";
import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/TenantStorageAuroraPostgres.js";
import { ExternalPostgresConfig } from "@webiny/project-aws/pulumi/apps/extensions/ExternalPostgresConfig.js";
import { PostgresDatabaseConfig } from "@webiny/project-aws/pulumi/apps/extensions/PostgresDatabaseConfig.js";
import { DefaultStorage } from "@webiny/project-aws/pulumi/apps/extensions/DefaultStorage.js";
import { createPostgresSecretPolicy } from "@webiny/project-aws/pulumi/apps/api/ApiSchemaSetup.js";
import { AddCorePostgresImpl } from "@webiny/project-aws/extensions/Postgres/AddCorePostgres.js";
import { WarnOnDefaultStorageChangeImpl } from "@webiny/project-aws/extensions/ProjectAws/WarnOnDefaultStorageChange.js";
import { EnsurePostgresSetupUnchangedImpl } from "@webiny/project-aws/extensions/ProjectAws/EnsurePostgresSetupUnchanged.js";
import { sealEnvVariables } from "@webiny/project-aws/pulumi/utils/lambdaEnvVariables.js";
import projectAwsDefinitions from "@webiny/project-aws/extensions/ProjectAws/definitions.js";
import awsExtensionDefinitions from "@webiny/project-aws/extensions/definitions.js";
import { PlanetScale } from "~/PlanetScale.js";
import {
    PLANETSCALE_EXTENSION_TYPE,
    PLANETSCALE_TENANT_STORAGE_EXTENSION_TYPE,
    planetScaleParamsSchema
} from "~/params.js";
import { PlanetScaleConfig, PlanetScaleTenantStorage } from "~/infra/PlanetScaleConfig.js";
import { addPlanetScaleToApi, PlanetScaleApiPulumiImpl } from "~/infra/PlanetScaleApiPulumi.js";
import { ValidatePlanetScaleBeforeCoreDeployImpl } from "~/infra/ValidatePlanetScaleBeforeCoreDeploy.js";
import { renderAwsConfig, toProjectConfig, useHostingType } from "./helpers/renderAwsConfig.js";
import { createApiApp, resolve } from "./helpers/createApiApp.js";

/**
 * `<Infra.Core.PlanetScale />`: the API runs on a PlanetScale Postgres branch. The functions use
 * its PgBouncer (6432) as `webiny_app.<branch id>`, the schema setup the database directly (5432)
 * as `webiny_migrator.<branch id>`, both over TLS verified against Node.js's own roots. Webiny
 * creates no database, no RDS Proxy and needs no VPC, and ships no CA.
 */

const HOST = "aws-eu-central-1-2.pg.psdb.cloud";
const BRANCH = "abc123def456";
const APP_PASSWORD = "app-role-test-password";
const MIGRATOR_PASSWORD = "migrator-role-test-password";
/* The ARNs of the secrets the api app creates, as the stand-in app names them. */
const APP_SECRET = "planetscale-app-pg.arn";
const MIGRATOR_SECRET = "planetscale-migrator-pg.arn";

const PARAMS = {
    host: HOST,
    branchId: BRANCH,
    appPassword: APP_PASSWORD,
    migratorPassword: MIGRATOR_PASSWORD
};

const PLANETSCALE = PlanetScaleConfig.fromParams(PARAMS);

/* The external database `<Infra.Core.PlanetScale />` renders, as the api app reads it. */
const EXTERNAL_POSTGRES = new ExternalPostgresConfig({
    storageFamily: "PlanetScale Postgres",
    poolSize: 8
});

/* What every API function connects with: PgBouncer, as the app role, TLS on Node's own roots. */
const API_ENV = {
    WEBINY_PG_HOST: HOST,
    WEBINY_PG_PORT: "6432",
    WEBINY_PG_DATABASE: "postgres",
    WEBINY_PG_USER: `webiny_app.${BRANCH}`,
    WEBINY_PG_SECRET_ARN: APP_SECRET,
    WEBINY_PG_SSL: "true",
    // The schema its tables live in, sent at connect as the `search_path`.
    WEBINY_PG_SCHEMA: "webiny"
};

/* What only the schema-setup function gets on top: the direct connection, as the migrator role. */
const SETUP_ENV = {
    WEBINY_PG_SETUP_PORT: "5432",
    WEBINY_PG_SETUP_USER: `webiny_migrator.${BRANCH}`,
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

/* Renders `<Infra.Core.PlanetScale />` as an AWS project's config. */
const renderPlanetScale = async (params: Record<string, unknown> = PARAMS) => {
    const restore = useHostingType("aws");
    try {
        return await renderAwsConfig(<PlanetScale {...(params as typeof PARAMS)} />);
    } finally {
        restore();
    }
};

/* The api app with the external database, and `<Infra.Core.PlanetScale />`'s Pulumi part on top. */
const createPlanetScaleApi = (
    planetScale = PLANETSCALE,
    options: { isProduction?: boolean } = {}
) => {
    const api = createApiApp(
        new ExternalPostgresConfig({
            storageFamily: EXTERNAL_POSTGRES.storageFamily,
            poolSize: planetScale.poolSize
        }),
        options
    );
    addPlanetScaleToApi(api.app, planetScale);
    return api;
};

describe("<Infra.Core.PlanetScale /> in an AWS project's config", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("aws");
    });

    afterEach(() => {
        restoreHostingType();
    });

    it("renders an external Postgres database, named PlanetScale, with the pg database setup", async () => {
        const config = await renderAwsConfig(<PlanetScale {...PARAMS} />);

        expect(config["Project/DatabaseSetup"]).toEqual({ setupName: "pg" });
        expect(config[PLANETSCALE_EXTENSION_TYPE]).toEqual(PARAMS);
        expect(config["Infra/ExternalPostgres"]).toEqual({
            storageFamily: "PlanetScale Postgres",
            component: "<Infra.Core.PlanetScale />",
            poolSize: 8
        });
        expect(config["Infra/AuroraPostgresCluster"]).toBeUndefined();
    });

    it("registers its definition, so the project SDK keeps it when it reads the config", async () => {
        const config = await renderAwsConfig(<PlanetScale {...PARAMS} />);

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
            path.join(import.meta.dirname, "..", "src", "definitions.js")
        ]);
        // Nothing reads these two by type, only the api extension each renders, as with Aurora.
        const wrappers = ["Project/HeadlessCmsPg", "Project/AcoPg"];
        const skipped = Object.keys(config).filter(type => !known.has(type));
        expect(skipped.filter(type => !wrappers.includes(type))).toEqual([]);
        expect(known.has(PLANETSCALE_EXTENSION_TYPE)).toBe(true);
    });

    it("fails to read its settings, instead of finding none, if its definition isn't registered", async () => {
        const config = await renderAwsConfig(<PlanetScale {...PARAMS} />);
        expect(PlanetScaleConfig.fromProjectConfig(toProjectConfig(config))).toBeDefined();

        const { ["Project/ExtensionDefinitions"]: _definitions, ...unregistered } = config;
        expect(() => PlanetScaleConfig.fromProjectConfig(toProjectConfig(unregistered))).toThrow(
            /Infra\/PlanetScale.*no definition is registered for it/
        );
    });

    it("hooks its own deploy check and Pulumi, and nothing into the core app", async () => {
        const config = await renderAwsConfig(<PlanetScale {...PARAMS} />);

        expect(fileNames(config, "Core/BeforeDeploy")).toEqual([
            "ValidatePlanetScaleBeforeCoreDeploy.js"
        ]);
        // No cluster, no RDS Proxy: no core Pulumi module at all.
        expect(fileNames(config, "Core/Pulumi")).toEqual([]);
        // The same checks before `deploy api` on its own, which runs no core step.
        expect(fileNames(config, "Api/BeforeDeploy")).toEqual([
            "ValidatePlanetScaleBeforeApiDeploy.js"
        ]);
        expect(fileNames(config, "Api/Pulumi")).toEqual(["PlanetScaleApiPulumi.js"]);
        // No CA to copy into the bundles or to map for `webiny watch`.
        expect(fileNames(config, "Api/BeforeWatch")).toEqual([]);

        for (const type of ["Core/BeforeDeploy", "Api/BeforeDeploy", "Api/Pulumi"]) {
            for (const hook of asArray(config[type])) {
                expect(hook.src, type).toContain(`${path.sep}planetscale${path.sep}`);
                // The file the deploy loads is there (as `.ts` in the package's source).
                expect(fs.existsSync(hook.src.replace(/\.js$/, ".ts")), hook.src).toBe(true);
            }
        }
    });

    it("builds the api with the Postgres handlers and knex + pg, and no CA of any kind", async () => {
        const config = await renderAwsConfig(<PlanetScale {...PARAMS} />);

        expect(fileNames(config, "Project/Decorator")).toEqual(["ReplaceApiLambdaFnHandlers.js"]);
        expect(fileNames(config, "Api/AfterBuild")).toEqual(["CopyPgModulesOnlyAfterApiBuild.js"]);
    });

    it("adds its connection errors' extension, the Postgres CMS storage and the ACO folder catalog to the api", async () => {
        const config = await renderAwsConfig(<PlanetScale {...PARAMS} />);

        expect(fileNames(config, "Api/Extension")).toEqual([
            "PlanetScaleConnectionErrors.js",
            "HeadlessCmsPgExtension.js",
            "AcoPgExtension.js"
        ]);
    });

    it("gives the api app an external database with the web function's pool", async () => {
        const defaults = toProjectConfig(await renderAwsConfig(<PlanetScale {...PARAMS} />));
        const custom = toProjectConfig(
            await renderAwsConfig(<PlanetScale {...PARAMS} poolSize={4} />)
        );

        expect(PostgresDatabaseConfig.fromExtension(defaults)).toEqual(EXTERNAL_POSTGRES);
        expect(PostgresDatabaseConfig.fromExtension(custom)).toEqual(
            new ExternalPostgresConfig({ storageFamily: "PlanetScale Postgres", poolSize: 4 })
        );
        expect(DefaultStorage.fromProjectConfig(defaults).family).toBe("PlanetScale Postgres");
    });

    it("gives its own Pulumi its settings, with the defaults filled in", async () => {
        const defaults = await renderAwsConfig(<PlanetScale {...PARAMS} />);
        const custom = await renderAwsConfig(
            <PlanetScale
                {...PARAMS}
                database="webiny"
                schema="cms"
                appRole="cms_app"
                migratorRole="cms_owner"
                poolSize={4}
            />
        );

        expect(PlanetScaleConfig.fromProjectConfig(toProjectConfig(defaults))).toMatchObject({
            host: HOST,
            branchId: BRANCH,
            database: "postgres",
            schema: "webiny",
            appRole: "webiny_app",
            appPassword: APP_PASSWORD,
            migratorRole: "webiny_migrator",
            migratorPassword: MIGRATOR_PASSWORD,
            poolSize: 8
        });
        const customConfig = PlanetScaleConfig.fromProjectConfig(toProjectConfig(custom))!;
        expect(customConfig).toMatchObject({
            database: "webiny",
            schema: "cms",
            appRole: "cms_app",
            migratorRole: "cms_owner",
            poolSize: 4
        });
        expect(customConfig.branchUser("cms_app")).toBe(`cms_app.${BRANCH}`);
        expect(PlanetScaleConfig.fromProjectConfig(toProjectConfig({}))).toBeUndefined();
    });

    it("refuses settings the branch can't be reached or logged into with", () => {
        const invalid = (params: Record<string, unknown>) =>
            planetScaleParamsSchema.safeParse({ ...PARAMS, ...params }).success;

        expect(planetScaleParamsSchema.safeParse(PARAMS).success).toBe(true);
        expect(invalid({ host: `postgresql://${HOST}:6432` })).toBe(false);
        expect(invalid({ host: `${HOST}:5432` })).toBe(false);
        expect(invalid({ branchId: "Main" })).toBe(false);
        expect(invalid({ branchId: `webiny_app.${BRANCH}` })).toBe(false);
        expect(invalid({ appPassword: "" })).toBe(false);
        expect(invalid({ migratorPassword: undefined })).toBe(false);
        expect(invalid({ appRole: "Webiny App" })).toBe(false);
        expect(invalid({ schema: "Webiny" })).toBe(false);
        expect(invalid({ poolSize: 0 })).toBe(false);
        // No `maxDbConnections`: PgBouncer's settings are the branch's, set by hand.
        expect(Object.keys(planetScaleParamsSchema.shape)).not.toContain("maxDbConnections");
    });
});

describe("deploy core with <Infra.Core.PlanetScale />", () => {
    const PLANETSCALE_EXTENSION: [unknown, ExtensionParams] = [PLANETSCALE_EXTENSION_TYPE, PARAMS];

    const validate = (extensions: Array<[unknown, ExtensionParams]>) => {
        return new ValidatePlanetScaleBeforeCoreDeployImpl(
            getProjectConfigService(extensions)
        ).execute();
    };

    const storage = (params: ExtensionParams): [unknown, ExtensionParams] => [
        PLANETSCALE_TENANT_STORAGE_EXTENSION_TYPE,
        { ...PARAMS, label: "Storage", ...params }
    ];

    it("passes without a VPC", async () => {
        await expect(validate([PLANETSCALE_EXTENSION])).resolves.toBeUndefined();
    });

    it("adds no Aurora cluster or RDS Proxy to the core app", async () => {
        const config = toProjectConfig(await renderPlanetScale());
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
            validate([PLANETSCALE_EXTENSION, [AuroraPostgresCluster, {}]])
        );
        expect(result.reason).toBe("Cannot deploy PlanetScale and Aurora Postgres together.");
    });

    it("stops with <Infra.Core.Supabase /> as well: both would be the one default database", async () => {
        const result = await failure(() =>
            validate([PLANETSCALE_EXTENSION, ["Infra/Supabase", { projectRef: "abc" }]])
        );
        expect(result.reason).toBe("Cannot deploy PlanetScale and Supabase together.");
        expect(result.message).toContain("<Infra.Core.Supabase />");
        expect(result.message).toContain("<Infra.Core.PlanetScale />");
        // The other provider's databases may still be tenant storages.
        expect(result.message).toContain("<Infra.TenantStorage.Supabase>");
    });

    it("stops with OpenSearch or blue-green deployments, which are DynamoDB-only", async () => {
        const openSearch = await failure(() =>
            validate([PLANETSCALE_EXTENSION, [PulumiOpenSearch, { enabled: true }]])
        );
        expect(openSearch.reason).toBe("Cannot deploy Postgres with OpenSearch enabled.");

        const blueGreen = await failure(() =>
            validate([PLANETSCALE_EXTENSION, [BlueGreenDeployments, { enabled: true }]])
        );
        expect(blueGreen.reason).toBe("Cannot deploy Postgres with blue-green deployments.");
    });

    it("passes with an Aurora tenant storage next to it", async () => {
        await validate([
            PLANETSCALE_EXTENSION,
            [TenantStorageAuroraPostgres, { id: "pg-eu", label: "EU" }]
        ]);
    });

    describe("the databases-apart check", () => {
        it("passes storages apart: another schema with its own roles, or another branch", async () => {
            await expect(
                validate([
                    PLANETSCALE_EXTENSION,
                    storage({
                        id: "s1",
                        schema: "webiny_s1",
                        appRole: "webiny_s1_app",
                        migratorRole: "webiny_s1_migrator"
                    }),
                    storage({ id: "s2", branchId: "otherbranch1" })
                ])
            ).resolves.toBeUndefined();
        });

        it("stops two storages in one schema of one branch", async () => {
            const result = await failure(() =>
                validate([
                    PLANETSCALE_EXTENSION,
                    storage({ id: "s1", appRole: "s1_app", migratorRole: "s1_migrator" })
                ])
            );
            expect(result.message).toBe(
                `<Infra.Core.PlanetScale /> and <Infra.TenantStorage.PlanetScale> "s1" both use the schema "webiny" of the PlanetScale branch "${BRANCH}". Their tenants' data would mix: give each storage a schema of its own (\`schema\`), with a role pair of its own.`
            );
        });

        it("stops one role pair used for two schemas", async () => {
            const result = await failure(() =>
                validate([PLANETSCALE_EXTENSION, storage({ id: "s1", schema: "webiny_s1" })])
            );
            expect(result.message).toContain(
                `both use the role "webiny_app" of the PlanetScale branch "${BRANCH}", for different schemas`
            );
        });

        it("runs with tenant storages alone, next to any default", async () => {
            const result = await failure(() =>
                validate([
                    storage({ id: "s1", schema: "webiny_s1" }),
                    storage({ id: "s2", schema: "webiny_s1" })
                ])
            );
            expect(result.message).toContain(
                `<Infra.TenantStorage.PlanetScale> "s1" and <Infra.TenantStorage.PlanetScale> "s2" both use the schema "webiny_s1"`
            );
        });
    });
});

describe("a core deploy that changes the default storage to or from <Infra.Core.PlanetScale />", () => {
    const SUPABASE: Array<[unknown, ExtensionParams]> = [
        [DatabaseSetup, { setupName: "pg" }],
        [
            ExternalPostgres,
            {
                storageFamily: "Supabase Postgres",
                component: "<Infra.Core.Supabase />",
                poolSize: 8
            }
        ]
    ];
    const AURORA: Array<[unknown, ExtensionParams]> = [[DatabaseSetup, { setupName: "pg" }]];
    const DDB: Array<[unknown, ExtensionParams]> = [];

    /* What `<Infra.Core.PlanetScale />` renders, as the core deploy reads it. */
    const planetScaleConfig = async () => toProjectConfig(await renderPlanetScale());

    const outputOf = (config: IProjectConfigModel) =>
        DefaultStorage.fromProjectConfig(config).toOutputs();

    const warn = async (output: Record<string, unknown>, configured: IProjectConfigModel) => {
        const warnings: string[] = [];
        await new WarnOnDefaultStorageChangeImpl(
            { execute: async () => output } as unknown as CoreStackOutputService.Interface,
            { execute: async () => configured } as unknown as GetProjectConfigService.Interface,
            { get: () => ({ env: "dev" }) } as unknown as ProjectSdkParamsService.Interface,
            { execute: async () => ["prod"] } as unknown as GetProductionEnvironments.Interface,
            { warning: (line: string) => warnings.push(line) } as unknown as UiService.Interface
        ).execute();
        return warnings;
    };

    const refusal = async (output: Record<string, unknown>, configured: IProjectConfigModel) => {
        try {
            await new EnsurePostgresSetupUnchangedImpl(
                { execute: async () => output } as unknown as CoreStackOutputService.Interface,
                { execute: async () => configured } as unknown as GetProjectConfigService.Interface
            ).execute();
        } catch (error) {
            return (error as Error).message;
        }
        throw new Error("Expected the check to refuse, and it passed.");
    };

    it("records PlanetScale as the default storage in the core's output", async () => {
        expect(outputOf(await planetScaleConfig())).toEqual({
            databaseSetup: "pg",
            defaultStorageFamily: "PlanetScale Postgres",
            defaultStorageComponent: "<Infra.Core.PlanetScale />"
        });
    });

    it("warns, as for Supabase, that no data is moved when it switches to another Postgres", async () => {
        const deployed = outputOf(await planetScaleConfig());

        const [toSupabase, ...rest] = await warn(deployed, projectConfigWith(SUPABASE));
        expect(rest).toEqual([]);
        expect(toSupabase).toContain("from PlanetScale Postgres to Supabase Postgres");
        expect(toSupabase).toContain("No data is moved");

        const [toAurora] = await warn(deployed, projectConfigWith(AURORA));
        expect(toAurora).toContain("from PlanetScale Postgres to Aurora Postgres");
    });

    it("warns, with the Aurora cluster's fate, when it replaces Aurora", async () => {
        const [warning] = await warn(
            outputOf(projectConfigWith(AURORA)),
            await planetScaleConfig()
        );
        expect(warning).toContain("from Aurora Postgres to PlanetScale Postgres");
        expect(warning).toContain("deletes the core's Aurora cluster");
    });

    it("stays quiet when nothing changed", async () => {
        const config = await planetScaleConfig();
        await expect(warn(outputOf(config), config)).resolves.toEqual([]);
    });

    it("refuses its removal, which would switch the API to DynamoDB, and says to add it back", async () => {
        const message = await refusal(outputOf(await planetScaleConfig()), projectConfigWith(DDB));
        expect(message).toContain("can't switch between DynamoDB and Postgres");
        expect(message).toContain("add <Infra.Core.PlanetScale />");
    });
});

const PLAIN_LAMBDAS = ["background-task", "fm-download", "graphql", "graphql-stream"];

describe("the API's functions on <Infra.Core.PlanetScale />", () => {
    let restoreRegion: string | undefined;

    beforeAll(() => {
        sealEnvVariables();
        restoreRegion = process.env.AWS_REGION;
        // The background-task and fm-download functions add the region's `sharp` layer.
        process.env.AWS_REGION = process.env.AWS_REGION || "eu-central-1";
    });

    afterAll(() => {
        if (restoreRegion === undefined) {
            delete process.env.AWS_REGION;
        }
    });

    it("connect through PgBouncer as the app role, verifying TLS with Node.js's own roots", async () => {
        const envs = await createPlanetScaleApi().functionEnvs();

        expect(Object.keys(envs).sort()).toEqual(
            [...PLAIN_LAMBDAS, "graphql-web", "schema-setup"].sort()
        );
        for (const [name, env] of Object.entries(envs)) {
            expect(env, name).toMatchObject(API_ENV);
            // No CA of any kind: not PlanetScale's, not the RDS bundle.
            expect(env, name).not.toHaveProperty("WEBINY_PG_SSL_CA");
            expect(env, name).not.toHaveProperty("NODE_EXTRA_CA_CERTS");
            // TLS is verified: nothing turns verification off.
            expect(env, name).not.toHaveProperty("WEBINY_PG_SSL_REJECT_UNAUTHORIZED");
            // No cluster writer: there's no Aurora.
            expect(env, name).not.toHaveProperty("WEBINY_PG_WRITER_HOST");
            expect(env, name).not.toHaveProperty("WEBINY_PG_PASSWORD");
            expect(JSON.stringify(env), name).not.toContain(APP_PASSWORD);
            expect(JSON.stringify(env), name).not.toContain(MIGRATOR_PASSWORD);
        }
    });

    it("keep their passwords out of the env, in the secrets the deploy creates", () => {
        expect(PLANETSCALE.toLambdaEnv(APP_SECRET)).toEqual(API_ENV);
        expect(PLANETSCALE.toSchemaSetupEnv(MIGRATOR_SECRET)).toEqual(SETUP_ENV);
    });

    it("store each role's password in a secret of its own, with the role's branch login", async () => {
        const api = createPlanetScaleApi();
        api.create();
        const secrets = api.resources.filter(
            resource => resource.type === aws.secretsmanager.Secret
        );
        expect(secrets.map(secret => secret.name).sort()).toEqual([
            "planetscale-app-pg",
            "planetscale-migrator-pg"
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

        expect(await stored("planetscale-app-pg")).toEqual({
            username: `webiny_app.${BRANCH}`,
            password: APP_PASSWORD
        });
        expect(await stored("planetscale-migrator-pg")).toEqual({
            username: `webiny_migrator.${BRANCH}`,
            password: MIGRATOR_PASSWORD
        });
    });

    it("let a destroyed environment be deployed again at once, but keep production's secrets for 7 days", () => {
        const recovery = (api: ReturnType<typeof createPlanetScaleApi>) =>
            ["planetscale-app-pg", "planetscale-migrator-pg"].map(
                name => api.one(aws.secretsmanager.Secret, name).raw.recoveryWindowInDays
            );

        expect(recovery(createPlanetScaleApi())).toEqual([0, 0]);
        expect(recovery(createPlanetScaleApi(PLANETSCALE, { isProduction: true }))).toEqual([7, 7]);
    });

    it("give the schema setup the direct connection as the migrator role, which no other function gets", async () => {
        const envs = await createPlanetScaleApi().functionEnvs();

        expect(envs["schema-setup"]).toMatchObject({ ...API_ENV, ...SETUP_ENV });
        // The same host: only the port and the user differ from the API's.
        expect(envs["schema-setup"].WEBINY_PG_HOST).toBe(envs.graphql.WEBINY_PG_HOST);
        expect(envs["schema-setup"]).not.toHaveProperty("WEBINY_PG_SETUP_HOST");

        for (const [name, env] of Object.entries(envs)) {
            if (name === "schema-setup") {
                continue;
            }
            const setupNames = Object.keys(env).filter(key => key.startsWith("WEBINY_PG_SETUP"));
            expect(setupNames, name).toEqual([]);
        }
    });

    it("get no env variable for the connection type, which is a build param", async () => {
        const envs = await createPlanetScaleApi().functionEnvs();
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
        const envs = await createPlanetScaleApi().functionEnvs();
        const custom = await createPlanetScaleApi(
            PlanetScaleConfig.fromParams({ ...PARAMS, poolSize: 4 })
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
            const rendered = await renderPlanetScale(params);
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
        const api = createPlanetScaleApi();
        api.create();
        const policy = api.one(aws.iam.RolePolicy, "planetscale-api-pg-secret");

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
        const api = createPlanetScaleApi();
        api.create();
        const graphqlRole = api.one(aws.iam.Role, "api-lambda-role");
        const setupRole = api.one(aws.iam.Role, "planetscale-schema-setup-role");
        const setupSecret = api.one(aws.iam.RolePolicy, "planetscale-schema-setup-pg-secret");

        expect(await resolve(setupSecret.raw.role)).toBe(await resolve(setupRole.output.id));
        expect(JSON.parse(await resolve(setupSecret.raw.policy as pulumi.Output<string>))).toEqual(
            createPostgresSecretPolicy([APP_SECRET, MIGRATOR_SECRET])
        );

        // The GraphQL function's policy, as the API role has.
        const attachment = (name: string) => api.one(aws.iam.RolePolicyAttachment, name);
        expect(
            await resolve(attachment("planetscale-schema-setup-role-policy").raw.policyArn)
        ).toBe(await resolve(attachment("api-lambda-role-policy").raw.policyArn));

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
        for (const name of ["planetscale-app-pg", "planetscale-migrator-pg"]) {
            expect(invocation.opts.dependsOn).toContain(
                api.one(aws.secretsmanager.SecretVersion, name).output
            );
        }
    });

    it("create no Aurora cluster, RDS Proxy or VPC resources", () => {
        const { resources } = createPlanetScaleApi();

        const unwanted = resources.filter(resource =>
            [aws.rds.Cluster, aws.rds.Proxy, aws.ec2.Vpc, aws.ec2.SecurityGroup].includes(
                resource.type as never
            )
        );
        expect(unwanted).toEqual([]);
    });

    it("are connected by the package's ApiPulumi only when the project has <Infra.Core.PlanetScale />", async () => {
        const run = async (extensions: Array<[unknown, ExtensionParams]>) => {
            const api = createApiApp(EXTERNAL_POSTGRES);
            const handler = new PlanetScaleApiPulumiImpl(getProjectConfigService(extensions));
            await handler.execute(api.app);
            return api.resources.filter(resource => resource.type === aws.secretsmanager.Secret);
        };

        expect(await run([])).toEqual([]);
        expect(await run([[PLANETSCALE_EXTENSION_TYPE, PARAMS]])).toHaveLength(2);
    });

    it("give an extra PlanetScale storage its own secrets and both connections in its entry", async () => {
        const storage = PlanetScaleTenantStorage.fromParams({
            ...PARAMS,
            id: "s1",
            label: "S1",
            schema: "webiny_s1",
            appRole: "webiny_s1_app",
            migratorRole: "webiny_s1_migrator"
        });
        const entry = storage.toEntry("s1-app.arn", "s1-migrator.arn");

        expect(entry).toEqual({
            id: "s1",
            label: "S1",
            retired: false,
            type: "postgres",
            connection: {
                ...API_ENV,
                WEBINY_PG_USER: `webiny_s1_app.${BRANCH}`,
                WEBINY_PG_SECRET_ARN: "s1-app.arn",
                WEBINY_PG_SCHEMA: "webiny_s1",
                WEBINY_PG_SETUP_PORT: "5432",
                WEBINY_PG_SETUP_USER: `webiny_s1_migrator.${BRANCH}`,
                WEBINY_PG_SETUP_SECRET_ARN: "s1-migrator.arn"
            }
        });

        const api = createApiApp(EXTERNAL_POSTGRES, { coreStorages: [] });
        addPlanetScaleToApi(api.app, PLANETSCALE, [storage]);
        api.create();
        expect(
            api.resources
                .filter(resource => resource.type === aws.secretsmanager.Secret)
                .map(secret => secret.name)
                .sort()
        ).toEqual([
            "planetscale-app-pg",
            "planetscale-migrator-pg",
            "storage-s1-planetscale-app-pg",
            "storage-s1-planetscale-migrator-pg",
            "tenant-storages"
        ]);
    });
});
