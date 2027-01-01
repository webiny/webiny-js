import React from "react";
import fs from "fs";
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
import { getStandaloneDatabase } from "@webiny/project-standalone/deploy/getStandaloneDbDriver.js";
import { toTenantStoragesEnv } from "@webiny/project-standalone/deploy/tenantStoragesEnv.js";
import { Supabase } from "~/Supabase.js";
import { TenantStorageSupabase } from "~/TenantStorageSupabase.js";
import supabaseDefinitions from "~/definitions.js";
import { SUPABASE_EXTENSION_TYPE } from "~/params.js";
import { SUPABASE_CA_SOURCE } from "~/infra/supabaseCa.js";
import { ValidateSupabaseBeforeApiWatchImpl } from "~/standalone/ValidateSupabaseBeforeApiWatch.js";
import { ValidateSupabaseBeforeApiBuildImpl } from "~/standalone/ValidateSupabaseBeforeApiBuild.js";
import { useHostingType } from "./helpers/renderAwsConfig.js";

/**
 * `<Infra.Core.Supabase />` in a standalone project: the same component and params as on AWS, as a
 * plain Postgres connection the server opens. Requests go through the transaction pooler (6543) as
 * `webiny_app.<ref>`, the schema setup at start through the session pooler (5432) as
 * `webiny_migrator.<ref>`, both with TLS verified against the package's copy of Supabase's root CA.
 */

const POOLER = "aws-0-eu-west-1.pooler.supabase.com";
const REF = "abcdefghijklmnopqrst";
const APP_PASSWORD = "app-role-test-password";
const MIGRATOR_PASSWORD = "migrator-role-test-password";

const PARAMS = {
    poolerHost: POOLER,
    projectRef: REF,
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
        ...supabaseDefinitions.map(def => def.type)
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
 */
const requestEnv = (overrides: Record<string, string> = {}) => ({
    WEBINY_PG_HOST: POOLER,
    WEBINY_PG_PORT: "6543",
    WEBINY_PG_USER: `webiny_app.${REF}`,
    WEBINY_PG_PASSWORD: APP_PASSWORD,
    WEBINY_PG_DATABASE: "postgres",
    WEBINY_PG_SSL_CA: SUPABASE_CA_SOURCE,
    WEBINY_PG_SCHEMA: "webiny",
    ...overrides
});

/*
 * The settings the schema setup replaces the storage's port, user and password with. Its host is
 * the storage's: the session pooler is on the same host as the transaction pooler.
 */
const setupEnv = (overrides: Record<string, string> = {}) => ({
    WEBINY_PG_SETUP_PORT: "5432",
    WEBINY_PG_SETUP_USER: `webiny_migrator.${REF}`,
    WEBINY_PG_SETUP_PASSWORD: MIGRATOR_PASSWORD,
    ...overrides
});

const STANDALONE_HOOK_FILES = [
    "standalone/ValidateSupabaseBeforeApiBuild.js",
    "standalone/ValidateSupabaseBeforeApiWatch.js"
];

describe("<Infra.Core.Supabase /> in a standalone project", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("standalone");
    });

    afterEach(() => {
        restoreHostingType();
    });

    it("is one component for both hostings, with the same params", () => {
        expect(Supabase.def.tags.hosting).toEqual(["aws", "standalone"]);
        expect(TenantStorageSupabase.def.tags.hosting).toEqual(["aws", "standalone"]);
    });

    it("renders <Infra.Core.Postgres> on the transaction pooler as the app role, with Supabase's CA", async () => {
        const config = await renderStandaloneConfig(<Supabase {...PARAMS} />);

        expect(config[SUPABASE_EXTENSION_TYPE]).toMatchObject(PARAMS);
        expect(config[Postgres.def.type]).toEqual({
            component: "<Infra.Core.Supabase />",
            host: POOLER,
            port: 6543,
            user: `webiny_app.${REF}`,
            password: APP_PASSWORD,
            database: "postgres",
            ssl: { ca: SUPABASE_CA_SOURCE }
        });
        expect(fs.existsSync(SUPABASE_CA_SOURCE)).toBe(true);
    });

    it("renders none of the AWS deploy steps, only its own standalone checks", async () => {
        const config = await renderStandaloneConfig(<Supabase {...PARAMS} />);

        for (const type of [
            ExternalPostgres.def.type,
            ApiPulumi.def.type,
            CoreBeforeDeploy.def.type,
            ApiAfterBuild.def.type
        ]) {
            expect(config[type]).toBeUndefined();
        }
        expect(hookFiles(config)).toEqual(STANDALONE_HOOK_FILES);
    });

    it("makes the server build on the Postgres storage", async () => {
        const config = await renderStandaloneConfig(<Supabase {...PARAMS} />);
        const projectConfig = toStandaloneProjectConfig(config);

        const database = await getStandaloneDatabase({
            execute: async () => projectConfig
        } as unknown as GetProjectConfigService.Interface);

        expect(database).toMatchObject({ driver: "postgres", tenantStorages: [] });
    });

    it("gives the server's requests the transaction pooler, as the app role, in the schema, with TLS verified", async () => {
        const config = await renderStandaloneConfig(<Supabase {...PARAMS} />);
        const env = serverEnv(config);

        expect(env).toMatchObject(requestEnv({ WEBINY_PG_POOL_MAX: "8" }));
        expect(env.WEBINY_PG_CONNECTION_STRING).toBeUndefined();
    });

    it("gives the schema setup at start the session pooler, as the migrator role, in the same schema", async () => {
        const config = await renderStandaloneConfig(<Supabase {...PARAMS} />);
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
            <Supabase
                {...PARAMS}
                schema="webiny_s1"
                appRole="webiny_s1_app"
                migratorRole="webiny_s1_migrator"
                database="other"
                poolSize={4}
            />
        );
        const env = serverEnv(config);

        expect(env).toMatchObject(
            requestEnv({
                WEBINY_PG_USER: `webiny_s1_app.${REF}`,
                WEBINY_PG_DATABASE: "other",
                WEBINY_PG_SCHEMA: "webiny_s1",
                WEBINY_PG_POOL_MAX: "4"
            })
        );
        expect(env).toMatchObject(setupEnv({ WEBINY_PG_SETUP_USER: `webiny_s1_migrator.${REF}` }));
    });
});

const S1_PARAMS = {
    ...PARAMS,
    id: "s1",
    label: "Supabase S1",
    schema: "webiny_s1",
    appRole: "webiny_s1_app",
    migratorRole: "webiny_s1_migrator"
};

describe("<Infra.Core.TenantStorage.Supabase> in a standalone project", () => {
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

    it("renders <Infra.Core.TenantStorage.Postgres> on the transaction pooler as its app role, with Supabase's CA, its schema and the migrator's setup connection", async () => {
        const config = await renderStandaloneConfig(
            <>
                <Supabase {...PARAMS} />
                <TenantStorageSupabase {...S1_PARAMS} />
            </>
        );

        expect(config[TenantStoragePostgres.def.type]).toEqual([
            {
                id: "s1",
                label: "Supabase S1",
                host: POOLER,
                port: 6543,
                user: `webiny_s1_app.${REF}`,
                password: APP_PASSWORD,
                database: "postgres",
                ssl: { ca: SUPABASE_CA_SOURCE },
                schema: "webiny_s1",
                setup: {
                    port: 5432,
                    user: `webiny_s1_migrator.${REF}`,
                    password: MIGRATOR_PASSWORD
                }
            }
        ]);
    });

    it("passes `retired` on only when it's set", async () => {
        const config = await renderStandaloneConfig(
            <>
                <TenantStorageSupabase {...S1_PARAMS} />
                <TenantStorageSupabase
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
            <TenantStorageSupabase {...S1_PARAMS} default />
        );
        const { database, env } = await storageEntry(config);

        expect(database).toMatchObject({ driver: null, family: null });
        expect(JSON.parse(env)).toMatchObject([{ id: "s1", default: true }]);
    });

    it("renders none of the AWS deploy steps, only its own standalone checks", async () => {
        const config = await renderStandaloneConfig(<TenantStorageSupabase {...S1_PARAMS} />);

        for (const type of [
            ExternalTenantStorage.def.type,
            ApiPulumi.def.type,
            CoreBeforeDeploy.def.type,
            ApiAfterBuild.def.type
        ]) {
            expect(config[type]).toBeUndefined();
        }
        expect(hookFiles(config)).toEqual(STANDALONE_HOOK_FILES);
    });

    it("gives tenants on the storage the transaction pooler as its app role, and its schema setup the session pooler as its migrator, in its schema", async () => {
        const config = await renderStandaloneConfig(
            <>
                <Supabase {...PARAMS} />
                <TenantStorageSupabase {...S1_PARAMS} />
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
                WEBINY_PG_USER: `webiny_s1_app.${REF}`,
                WEBINY_PG_SCHEMA: "webiny_s1"
            }),
            ...setupEnv({ WEBINY_PG_SETUP_USER: `webiny_s1_migrator.${REF}` })
        });
    });

    describe("before the server is watched or built", () => {
        const check = async (children: React.ReactNode) => {
            const config = await renderStandaloneConfig(children);
            const projectConfig = toStandaloneProjectConfig(config);
            const getProjectConfigService = {
                execute: async () => projectConfig
            } as unknown as GetProjectConfigService.Interface;
            const hooks = [
                new ValidateSupabaseBeforeApiWatchImpl(getProjectConfigService),
                new ValidateSupabaseBeforeApiBuildImpl(getProjectConfigService)
            ];
            return Promise.all(hooks.map(hook => hook.execute()));
        };

        it("accepts a default and a storage in schemas of their own, with role pairs of their own", async () => {
            await expect(
                check(
                    <>
                        <Supabase {...PARAMS} />
                        <TenantStorageSupabase {...S1_PARAMS} />
                    </>
                )
            ).resolves.toBeDefined();
        });

        it("refuses two storages in one schema of the project", async () => {
            await expect(
                check(
                    <>
                        <Supabase {...PARAMS} />
                        <TenantStorageSupabase {...S1_PARAMS} schema="webiny" />
                    </>
                )
            ).rejects.toThrow(
                '<Infra.Core.Supabase /> and <Infra.Core.TenantStorage.Supabase> "s1" both use the schema "webiny"'
            );
        });

        it("refuses one role pair for two schemas", async () => {
            await expect(
                check(
                    <>
                        <Supabase {...PARAMS} />
                        <TenantStorageSupabase
                            {...S1_PARAMS}
                            appRole="webiny_app"
                            migratorRole="webiny_migrator"
                        />
                    </>
                )
            ).rejects.toThrow('both use the role "webiny_app"');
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

        const databaseOf = async (children: React.ReactNode) => {
            const projectConfig = toStandaloneProjectConfig(await renderStandaloneConfig(children));
            return getStandaloneDatabase({
                execute: async () => projectConfig
            } as unknown as GetProjectConfigService.Interface);
        };

        it.each([["<Infra.Core.Postgres />", <Postgres key="postgres" {...POSTGRES_PARAMS} />]])(
            "is refused with %s, in either order",
            async (name, line) => {
                await expect(
                    databaseOf(
                        <>
                            {line}
                            <Supabase {...PARAMS} />
                        </>
                    )
                ).rejects.toThrow(`${name} and <Infra.Core.Supabase />`);
                await expect(
                    databaseOf(
                        <>
                            <Supabase {...PARAMS} />
                            {line}
                        </>
                    )
                ).rejects.toThrow(`<Infra.Core.Supabase /> and ${name}`);
            }
        );
    });
});
