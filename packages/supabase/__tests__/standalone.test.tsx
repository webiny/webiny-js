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
import { ApiBeforeWatch, ApiAfterBuild } from "@webiny/project/extensions/index.js";
import { Postgres } from "@webiny/project-extensions-standalone/extensions/Postgres.js";
import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/ExternalPostgres.js";
import { ApiPulumi } from "@webiny/project-extensions-aws/extensions/ApiPulumi.js";
import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/extensions/hooks/CoreBeforeDeploy.js";
import { getStandaloneDatabase } from "@webiny/project-standalone/deploy/getStandaloneDbDriver.js";
import { readPgConnectionEnv, readPgSchemaSetupEnv } from "@webiny/api-storage-pg";
import { Supabase } from "~/Supabase.js";
import { TenantStorageSupabase } from "~/TenantStorageSupabase.js";
import supabaseDefinitions from "~/definitions.js";
import { SUPABASE_EXTENSION_TYPE } from "~/params.js";
import { SUPABASE_CA_SOURCE } from "~/infra/supabaseCa.js";
import { useHostingType } from "./helpers/renderAwsConfig.js";

/**
 * `<Infra.Supabase />` in a standalone project: the same component and params as on AWS, as a plain
 * Postgres connection the server opens. Requests go through the transaction pooler (6543) as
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
        Postgres.def.type,
        EnvVar.def.type,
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

describe("<Infra.Supabase /> in a standalone project", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("standalone");
    });

    afterEach(() => {
        restoreHostingType();
    });

    it("is one component for both hostings, with the same params", () => {
        expect(Supabase.def.tags.hosting).toBe("all");
        // Tenant storages on Supabase stay AWS-only for now.
        expect(TenantStorageSupabase.def.tags.hosting).toBe("aws");
    });

    it("renders <Infra.Postgres> on the transaction pooler as the app role, with Supabase's CA", async () => {
        const config = await renderStandaloneConfig(<Supabase {...PARAMS} />);

        expect(config[SUPABASE_EXTENSION_TYPE]).toMatchObject(PARAMS);
        expect(config[Postgres.def.type]).toEqual({
            host: POOLER,
            port: 6543,
            user: `webiny_app.${REF}`,
            password: APP_PASSWORD,
            database: "postgres",
            ssl: { ca: SUPABASE_CA_SOURCE }
        });
        expect(fs.existsSync(SUPABASE_CA_SOURCE)).toBe(true);
    });

    it("renders none of the AWS deploy steps", async () => {
        const config = await renderStandaloneConfig(<Supabase {...PARAMS} />);

        for (const type of [
            ExternalPostgres.def.type,
            ApiPulumi.def.type,
            CoreBeforeDeploy.def.type,
            ApiAfterBuild.def.type,
            ApiBeforeWatch.def.type
        ]) {
            expect(config[type]).toBeUndefined();
        }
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

        const { connection, poolMax } = readPgConnectionEnv(env);

        expect(connection).toMatchObject({
            host: POOLER,
            port: 6543,
            user: `webiny_app.${REF}`,
            password: APP_PASSWORD,
            database: "postgres",
            options: "-c search_path=webiny"
        });
        expect(connection.ssl).toEqual({ ca: fs.readFileSync(SUPABASE_CA_SOURCE, "utf8") });
        expect(poolMax).toBe(8);
    });

    it("gives the schema setup at start the session pooler, as the migrator role, in the same schema", async () => {
        const config = await renderStandaloneConfig(<Supabase {...PARAMS} />);
        const setupEnv = readPgSchemaSetupEnv(serverEnv(config));

        const { connection } = readPgConnectionEnv(setupEnv);

        expect(connection).toMatchObject({
            host: POOLER,
            port: 5432,
            user: `webiny_migrator.${REF}`,
            password: MIGRATOR_PASSWORD,
            database: "postgres",
            options: "-c search_path=webiny"
        });
        expect(connection.ssl).toEqual({ ca: fs.readFileSync(SUPABASE_CA_SOURCE, "utf8") });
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

        expect(readPgConnectionEnv(env)).toMatchObject({
            connection: {
                user: `webiny_s1_app.${REF}`,
                database: "other",
                options: "-c search_path=webiny_s1"
            },
            poolMax: 4
        });
        expect(readPgConnectionEnv(readPgSchemaSetupEnv(env))).toMatchObject({
            connection: {
                user: `webiny_s1_migrator.${REF}`,
                options: "-c search_path=webiny_s1"
            }
        });
    });
});
