import React from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import type {
    GetProjectConfigService,
    ProjectSdkParamsService
} from "@webiny/project/abstractions/index.js";
import type { IHydratedProjectConfig } from "@webiny/project/abstractions/models/index.js";
import { ProjectConfigModel } from "@webiny/project/models/ProjectConfigModel.js";
import { EnvVar } from "@webiny/project/extensions/EnvVar.js";
import { MainStorage } from "@webiny/project/extensions/MainStorage.js";
import { ApiBeforeBuild, ApiBeforeWatch, ApiAfterBuild } from "@webiny/project/extensions/index.js";
import { Postgres } from "@webiny/project-extensions-standalone/extensions/Postgres.js";
import { TenantStoragePostgres } from "@webiny/project-extensions-standalone/extensions/TenantStoragePostgres.js";
import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/ExternalPostgres.js";
import { ExternalTenantStorage } from "@webiny/project-extensions-aws/extensions/ExternalTenantStorage.js";
import { ApiPulumi } from "@webiny/project-extensions-aws/extensions/ApiPulumi.js";
import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/extensions/hooks/CoreBeforeDeploy.js";
import { ApiBeforeDeploy } from "@webiny/project-extensions-aws/extensions/hooks/ApiBeforeDeploy.js";
import { getStandaloneDatabase } from "@webiny/project-standalone/deploy/getStandaloneDbDriver.js";
import { toTenantStoragesEnv } from "@webiny/project-standalone/deploy/tenantStoragesEnv.js";
import { Supabase } from "@webiny/supabase";
import { PlanetScale } from "~/PlanetScale.js";
import { TenantStoragePlanetScale } from "~/TenantStoragePlanetScale.js";
import planetScaleDefinitions from "~/definitions.js";
import { PLANETSCALE_EXTENSION_TYPE } from "~/params.js";
import { ValidatePlanetScaleBeforeApiWatchImpl } from "~/standalone/ValidatePlanetScaleBeforeApiWatch.js";
import { ValidatePlanetScaleBeforeApiBuildImpl } from "~/standalone/ValidatePlanetScaleBeforeApiBuild.js";
import { useHostingType } from "./helpers/renderAwsConfig.js";

/**
 * `<Infra.Core.PlanetScale />` in a standalone project: the same component and params as on AWS, as
 * a plain Postgres connection the server opens. Requests go through the branch's PgBouncer (6432)
 * as `webiny_app.<branch id>`, the schema setup at start to the database directly (5432) as
 * `webiny_migrator.<branch id>`, both with TLS verified against Node.js's own roots: no CA.
 */

const HOST = "aws-eu-central-1-2.pg.psdb.cloud";
const BRANCH = "abc123def456";
const APP_PASSWORD = "app-role-test-password";
const MIGRATOR_PASSWORD = "migrator-role-test-password";

const PARAMS = {
    host: HOST,
    branchId: BRANCH,
    appPassword: APP_PASSWORD,
    migratorPassword: MIGRATOR_PASSWORD
};

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const asArray = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []);

const renderStandaloneConfig = async (children: React.ReactNode) => {
    const Extensions = () => <>{children}</>;
    return (await renderExtensions({ Extensions, sdkParams })) as Record<string, any>;
};

/* The env the config's `<Infra.EnvVar>`s give the server, as `applyEnvVars` sets it. */
const serverEnv = (config: Record<string, any>): Record<string, string> => {
    return Object.fromEntries(
        asArray(config[EnvVar.def.type]).map((env: { varName: string; value: string }) => [
            env.varName,
            env.value
        ])
    );
};

/*
 * The config as the standalone server's build reads it: with the definitions a standalone project
 * registers that this test needs, and the package's own.
 */
const toStandaloneProjectConfig = (config: Record<string, any>) => {
    const known = new Set([
        MainStorage.def.type,
        Postgres.def.type,
        TenantStoragePostgres.def.type,
        EnvVar.def.type,
        ApiBeforeWatch.def.type,
        ApiBeforeBuild.def.type,
        ...planetScaleDefinitions.map(def => def.type)
    ]);
    const hydrated: Record<string, unknown> = {};
    const undefinedTypes: string[] = [];
    for (const [type, value] of Object.entries(config)) {
        if (!known.has(type)) {
            undefinedTypes.push(type);
            continue;
        }
        hydrated[type] = asArray(value).map(params => ({ params }));
    }
    return ProjectConfigModel.create(hydrated as IHydratedProjectConfig, { undefinedTypes });
};

/* The files the config's api watch and build hooks load, by name. */
const hookFiles = (config: Record<string, any>): string[] => {
    return [ApiBeforeWatch.def.type, ApiBeforeBuild.def.type]
        .flatMap(type => asArray(config[type]))
        .map((hook: { src: string }) => hook.src.split("/").slice(-2).join("/"))
        .sort();
};

/*
 * The server reads its connections from these `WEBINY_PG_*` names (`readPgConnectionEnv` and
 * `readPgSchemaSetupEnv` in @webiny/api-storage-pg, whose own tests cover how). This package can't
 * depend on that one (it would make a workspace cycle), so its tests stop at the names and values.
 * `WEBINY_PG_SSL=true` with no CA: TLS verified against Node.js's own roots.
 */
const requestEnv = (overrides: Record<string, string> = {}) => ({
    WEBINY_PG_HOST: HOST,
    WEBINY_PG_PORT: "6432",
    WEBINY_PG_USER: `webiny_app.${BRANCH}`,
    WEBINY_PG_PASSWORD: APP_PASSWORD,
    WEBINY_PG_DATABASE: "postgres",
    WEBINY_PG_SSL: "true",
    WEBINY_PG_SCHEMA: "webiny",
    ...overrides
});

/*
 * The settings the schema setup replaces the storage's port, user and password with. Its host is
 * the storage's: PgBouncer and the database are on the same host.
 */
const setupEnv = (overrides: Record<string, string> = {}) => ({
    WEBINY_PG_SETUP_PORT: "5432",
    WEBINY_PG_SETUP_USER: `webiny_migrator.${BRANCH}`,
    WEBINY_PG_SETUP_PASSWORD: MIGRATOR_PASSWORD,
    ...overrides
});

/* No CA, no client certificate, nothing that turns verification off. */
const expectNoCustomTls = (env: Record<string, string>) => {
    for (const name of [
        "WEBINY_PG_SSL_CA",
        "WEBINY_PG_SSL_KEY",
        "WEBINY_PG_SSL_CERT",
        "WEBINY_PG_SSL_REJECT_UNAUTHORIZED"
    ]) {
        expect(env[name]).toBeUndefined();
    }
};

const STANDALONE_HOOK_FILES = [
    "standalone/ValidatePlanetScaleBeforeApiBuild.js",
    "standalone/ValidatePlanetScaleBeforeApiWatch.js"
];

const AWS_STEP_TYPES = [
    ApiPulumi.def.type,
    CoreBeforeDeploy.def.type,
    ApiBeforeDeploy.def.type,
    ApiAfterBuild.def.type
];

/*
 * `<HeadlessCmsPg />` and `<AcoPg />`: a standalone project's config adds them itself only for its
 * own Postgres, so the component brings them, as on AWS.
 */
const CMS_MODULE_TYPES = ["Project/HeadlessCmsPg", "Project/AcoPg"];

describe("<Infra.Core.PlanetScale /> in a standalone project", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("standalone");
    });

    afterEach(() => {
        restoreHostingType();
    });

    it("is one component for every hosting type, with the same params", () => {
        expect(PlanetScale.def.tags.hosting).toEqual(["aws", "standalone", "cloudflare"]);
        expect(TenantStoragePlanetScale.def.tags.hosting).toEqual([
            "aws",
            "standalone",
            "cloudflare"
        ]);
    });

    it("renders <Infra.Core.Postgres> on PgBouncer as the app role, with TLS and no CA", async () => {
        const config = await renderStandaloneConfig(<PlanetScale {...PARAMS} />);

        expect(config[PLANETSCALE_EXTENSION_TYPE]).toMatchObject(PARAMS);
        expect(config[Postgres.def.type]).toEqual({
            component: "<Infra.Core.PlanetScale />",
            host: HOST,
            port: 6432,
            user: `webiny_app.${BRANCH}`,
            password: APP_PASSWORD,
            database: "postgres",
            ssl: true
        });
    });

    it("renders none of the AWS deploy steps, only its own standalone checks", async () => {
        const config = await renderStandaloneConfig(<PlanetScale {...PARAMS} />);

        for (const type of [ExternalPostgres.def.type, ...AWS_STEP_TYPES]) {
            expect(config[type]).toBeUndefined();
        }
        expect(hookFiles(config)).toEqual(STANDALONE_HOOK_FILES);
    });

    it("brings the Postgres CMS storage and the folder catalog, as on AWS", async () => {
        const config = await renderStandaloneConfig(<PlanetScale {...PARAMS} />);

        for (const type of CMS_MODULE_TYPES) {
            expect(config[type]).toBeDefined();
        }
    });

    it("makes the server build on the Postgres storage", async () => {
        const config = await renderStandaloneConfig(<PlanetScale {...PARAMS} />);
        const projectConfig = toStandaloneProjectConfig(config);

        const database = await getStandaloneDatabase({
            execute: async () => projectConfig
        } as unknown as GetProjectConfigService.Interface);

        expect(database).toMatchObject({ driver: "postgres", tenantStorages: [] });
    });

    it("gives the server's requests PgBouncer, as the app role, in the schema, with TLS verified against Node.js's roots", async () => {
        const config = await renderStandaloneConfig(<PlanetScale {...PARAMS} />);
        const env = serverEnv(config);

        expect(env).toMatchObject(requestEnv({ WEBINY_PG_POOL_MAX: "8" }));
        expect(env.WEBINY_PG_CONNECTION_STRING).toBeUndefined();
        expectNoCustomTls(env);
    });

    it("gives the schema setup at start the direct connection, as the migrator role, in the same schema", async () => {
        const config = await renderStandaloneConfig(<PlanetScale {...PARAMS} />);
        const env = serverEnv(config);

        // Only the port, user and password are the setup's own: the host, database, TLS and schema
        // stay the storage's.
        expect(env).toMatchObject(setupEnv());
        expect(
            Object.keys(env)
                .filter(name => name.startsWith("WEBINY_PG_SETUP_"))
                .sort()
        ).toEqual(Object.keys(setupEnv()).sort());
    });

    it("takes its own schema, roles, database and pool size", async () => {
        const config = await renderStandaloneConfig(
            <PlanetScale
                {...PARAMS}
                schema="webiny_local"
                appRole="webiny_local_app"
                migratorRole="webiny_local_migrator"
                database="other"
                poolSize={4}
            />
        );
        const env = serverEnv(config);

        expect(env).toMatchObject(
            requestEnv({
                WEBINY_PG_USER: `webiny_local_app.${BRANCH}`,
                WEBINY_PG_DATABASE: "other",
                WEBINY_PG_SCHEMA: "webiny_local",
                WEBINY_PG_POOL_MAX: "4"
            })
        );
        expect(env).toMatchObject(
            setupEnv({ WEBINY_PG_SETUP_USER: `webiny_local_migrator.${BRANCH}` })
        );
    });
});

const S1_PARAMS = {
    ...PARAMS,
    id: "s1",
    label: "PlanetScale S1",
    schema: "webiny_s1",
    appRole: "webiny_s1_app",
    migratorRole: "webiny_s1_migrator"
};

describe("<Infra.Core.TenantStorage.PlanetScale> in a standalone project", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("standalone");
    });

    afterEach(() => {
        restoreHostingType();
    });

    /* The storage's entry in `WEBINY_TENANT_STORAGES`, as `webiny watch` / `serve` set it. */
    const storageEntry = async (config: Record<string, any>) => {
        const database = await getStandaloneDatabase({
            execute: async () => toStandaloneProjectConfig(config)
        } as unknown as GetProjectConfigService.Interface);
        return { database, env: toTenantStoragesEnv(database.tenantStorages) };
    };

    it("renders <Infra.Core.TenantStorage.Postgres> on PgBouncer as its app role, with TLS, its schema and the migrator's direct setup connection", async () => {
        const config = await renderStandaloneConfig(
            <>
                <PlanetScale {...PARAMS} />
                <TenantStoragePlanetScale {...S1_PARAMS} />
            </>
        );

        expect(config[TenantStoragePostgres.def.type]).toEqual([
            {
                id: "s1",
                label: "PlanetScale S1",
                host: HOST,
                port: 6432,
                user: `webiny_s1_app.${BRANCH}`,
                password: APP_PASSWORD,
                database: "postgres",
                ssl: true,
                schema: "webiny_s1",
                setup: {
                    port: 5432,
                    user: `webiny_s1_migrator.${BRANCH}`,
                    password: MIGRATOR_PASSWORD
                }
            }
        ]);
    });

    it("passes `retired` on only when it's set", async () => {
        const config = await renderStandaloneConfig(
            <>
                <TenantStoragePlanetScale {...S1_PARAMS} />
                <TenantStoragePlanetScale
                    {...S1_PARAMS}
                    id="s2"
                    schema="webiny_s2"
                    appRole="webiny_s2_app"
                    migratorRole="webiny_s2_migrator"
                    retired
                />
            </>
        );

        const [s1, s2] = config[TenantStoragePostgres.def.type];
        expect("retired" in s1).toBe(false);
        expect(s2.retired).toBe(true);
    });

    it("passes `default` on to the server, which then needs no main storage", async () => {
        const config = await renderStandaloneConfig(
            <TenantStoragePlanetScale {...S1_PARAMS} default />
        );
        const { database, env } = await storageEntry(config);

        expect(database).toMatchObject({ driver: null, family: null });
        expect(JSON.parse(env)).toMatchObject([{ id: "s1", default: true }]);
    });

    it("renders none of the AWS deploy steps, only its own standalone checks", async () => {
        const config = await renderStandaloneConfig(<TenantStoragePlanetScale {...S1_PARAMS} />);

        for (const type of [ExternalTenantStorage.def.type, ...AWS_STEP_TYPES]) {
            expect(config[type]).toBeUndefined();
        }
        expect(hookFiles(config)).toEqual(STANDALONE_HOOK_FILES);
    });

    it("brings the Postgres CMS storage and the folder catalog for tenants on it, as on AWS", async () => {
        const config = await renderStandaloneConfig(<TenantStoragePlanetScale {...S1_PARAMS} />);

        for (const type of CMS_MODULE_TYPES) {
            expect(config[type]).toBeDefined();
        }
    });

    it("gives tenants on the storage PgBouncer as its app role, and its schema setup the direct connection as its migrator, in its schema", async () => {
        const config = await renderStandaloneConfig(
            <>
                <PlanetScale {...PARAMS} />
                <TenantStoragePlanetScale {...S1_PARAMS} />
            </>
        );
        const { database, env } = await storageEntry(config);
        expect(database).toMatchObject({ driver: "postgres" });
        expect(database.tenantStorages.map(storage => storage.id)).toEqual(["s1"]);

        // The entry the API builds the storage from: its connection under the default storage's
        // names, and its schema setup's own (`createPgTenantStorages` in @webiny/api-storage-pg).
        const [entry] = JSON.parse(env);
        expect(entry.id).toBe("s1");
        expect(entry.connection).toMatchObject({
            ...requestEnv({
                WEBINY_PG_USER: `webiny_s1_app.${BRANCH}`,
                WEBINY_PG_SCHEMA: "webiny_s1"
            }),
            ...setupEnv({ WEBINY_PG_SETUP_USER: `webiny_s1_migrator.${BRANCH}` })
        });
        expectNoCustomTls(entry.connection);
    });

    describe("before the server is watched or built", () => {
        const check = async (children: React.ReactNode) => {
            const config = await renderStandaloneConfig(children);
            const projectConfig = toStandaloneProjectConfig(config);
            const getProjectConfigService = {
                execute: async () => projectConfig
            } as unknown as GetProjectConfigService.Interface;
            const hooks = [
                new ValidatePlanetScaleBeforeApiWatchImpl(getProjectConfigService),
                new ValidatePlanetScaleBeforeApiBuildImpl(getProjectConfigService)
            ];
            return Promise.all(hooks.map(hook => hook.execute()));
        };

        it("accepts a default and a storage in schemas of their own, with role pairs of their own", async () => {
            await expect(
                check(
                    <>
                        <PlanetScale {...PARAMS} />
                        <TenantStoragePlanetScale {...S1_PARAMS} />
                    </>
                )
            ).resolves.toBeDefined();
        });

        it("refuses two storages in one schema of the branch", async () => {
            await expect(
                check(
                    <>
                        <PlanetScale {...PARAMS} />
                        <TenantStoragePlanetScale {...S1_PARAMS} schema="webiny" />
                    </>
                )
            ).rejects.toThrow(
                '<Infra.Core.PlanetScale /> and <Infra.Core.TenantStorage.PlanetScale> "s1" both use the schema "webiny"'
            );
        });

        it("refuses one role pair for two schemas", async () => {
            await expect(
                check(
                    <>
                        <PlanetScale {...PARAMS} />
                        <TenantStoragePlanetScale
                            {...S1_PARAMS}
                            appRole="webiny_app"
                            migratorRole="webiny_migrator"
                        />
                    </>
                )
            ).rejects.toThrow('both use the role "webiny_app"');
        });

        /* The config rendered from `children`, with Supabase components of the given types added. */
        const checkWithSupabase = async (children: React.ReactNode, supabaseTypes: string[]) => {
            // Supabase's components by type: this package doesn't depend on @webiny/supabase.
            const config = await renderStandaloneConfig(children);
            const projectConfig = toStandaloneProjectConfig(config);
            const withSupabase = Object.assign(Object.create(projectConfig), {
                extensionsByType: (type: unknown) =>
                    supabaseTypes.includes(type as string)
                        ? [{ params: {} }]
                        : projectConfig.extensionsByType(type as never)
            });
            const getProjectConfigService = {
                execute: async () => withSupabase
            } as unknown as GetProjectConfigService.Interface;
            return Promise.all(
                [
                    new ValidatePlanetScaleBeforeApiWatchImpl(getProjectConfigService),
                    new ValidatePlanetScaleBeforeApiBuildImpl(getProjectConfigService)
                ].map(hook => hook.execute())
            );
        };

        it("accepts a Supabase tenant storage next to <Infra.Core.PlanetScale /> and its storages", async () => {
            await expect(
                checkWithSupabase(
                    <>
                        <PlanetScale {...PARAMS} />
                        <TenantStoragePlanetScale {...S1_PARAMS} />
                    </>,
                    ["Infra/TenantStorage/Supabase"]
                )
            ).resolves.toBeDefined();
        });

        it("accepts a PlanetScale tenant storage next to <Infra.Core.Supabase />", async () => {
            await expect(
                checkWithSupabase(<TenantStoragePlanetScale {...S1_PARAMS} />, [
                    "Infra/Supabase",
                    "Infra/TenantStorage/Supabase"
                ])
            ).resolves.toBeDefined();
        });
    });

    /* Both render the one `<Infra.Core.Postgres>`, so the later would silently replace the other. */
    describe("next to another main storage", () => {
        const POSTGRES_PARAMS = {
            host: "db",
            port: 5432,
            user: "u",
            password: "p",
            database: "webiny"
        };
        const SUPABASE_PARAMS = {
            poolerHost: "aws-0-eu-central-1.pooler.supabase.com",
            projectRef: "abcdefghijklmnopqrst",
            appPassword: APP_PASSWORD,
            migratorPassword: MIGRATOR_PASSWORD
        };

        const databaseOf = async (children: React.ReactNode) => {
            const projectConfig = toStandaloneProjectConfig(await renderStandaloneConfig(children));
            return getStandaloneDatabase({
                execute: async () => projectConfig
            } as unknown as GetProjectConfigService.Interface);
        };

        it.each([
            ["<Infra.Core.Postgres />", <Postgres key="postgres" {...POSTGRES_PARAMS} />],
            ["<Infra.Core.Supabase />", <Supabase key="supabase" {...SUPABASE_PARAMS} />]
        ])("is refused with %s, in either order", async (name, line) => {
            await expect(
                databaseOf(
                    <>
                        {line}
                        <PlanetScale {...PARAMS} />
                    </>
                )
            ).rejects.toThrow(`${name} and <Infra.Core.PlanetScale />`);
            await expect(
                databaseOf(
                    <>
                        <PlanetScale {...PARAMS} />
                        {line}
                    </>
                )
            ).rejects.toThrow(`<Infra.Core.PlanetScale /> and ${name}`);
        });
    });
});
