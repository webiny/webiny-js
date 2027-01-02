import React from "react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import type { IHydratedProjectConfig } from "@webiny/project/abstractions/models/index.js";
import { ProjectConfigModel } from "@webiny/project/models/ProjectConfigModel.js";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import { ApiObjectCount } from "@webiny/project-extensions-cloudflare";
import { CloudflareDatabases } from "@webiny/project-extensions-cloudflare";
import { planetScaleParamsSchema } from "~/params.js";
import { tenantStoragePlanetScaleParamsSchema } from "~/params.js";
import { PlanetScale } from "~/PlanetScale.js";
import { TenantStoragePlanetScale } from "~/TenantStoragePlanetScale.js";
import { ValidatePlanetScaleBeforeApiBuildImpl } from "~/standalone/ValidatePlanetScaleBeforeApiBuild.js";
import { useHostingType } from "./helpers/renderAwsConfig.js";

const PARAMS = {
    host: "aws-eu-central-1-2.pg.psdb.cloud",
    branchId: "abc123def456",
    appPassword: "app-role-test-password",
    migratorPassword: "migrator-role-test-password"
};

const S1_PARAMS = {
    ...PARAMS,
    id: "s1",
    label: "S1",
    schema: "webiny_s1",
    appRole: "webiny_s1_app",
    migratorRole: "webiny_s1_migrator",
    appPassword: "s1-app-test-password",
    migratorPassword: "s1-migrator-test-password"
};

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const asArray = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []);

const render = async (children: React.ReactNode) => {
    const Extensions = () => <>{children}</>;
    return (await renderExtensions({ Extensions, sdkParams })) as Record<string, any>;
};

const toProjectConfig = (config: Record<string, any>) => {
    const hydrated: Record<string, unknown> = {};
    for (const [type, value] of Object.entries(config)) {
        hydrated[type] = asArray(value).map(params => ({ params }));
    }
    return ProjectConfigModel.create(hydrated as IHydratedProjectConfig, { undefinedTypes: [] });
};

const readDatabases = async (children: React.ReactNode) => {
    const config = await render(children);
    return CloudflareDatabases.fromProjectConfig(toProjectConfig(config));
};

describe("PlanetScale in a Cloudflare project", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("cloudflare");
    });

    afterEach(() => {
        restoreHostingType();
    });

    it("sends the API to PgBouncer as the app role, with 5 connections per object", async () => {
        const databases = await readDatabases(<PlanetScale {...PARAMS} />);

        expect(databases.getApiSettings()).toEqual({
            variables: {
                WEBINY_PG_HOST: "aws-eu-central-1-2.pg.psdb.cloud",
                WEBINY_PG_PORT: "6432",
                WEBINY_PG_USER: "webiny_app.abc123def456",
                WEBINY_PG_DATABASE: "postgres",
                WEBINY_PG_SCHEMA: "webiny",
                WEBINY_PG_SSL: "true",
                WEBINY_PG_POOL_MAX: "5"
            },
            secrets: { WEBINY_PG_PASSWORD: "app-role-test-password" }
        });
    });

    it("sends the setup Worker's schema setup to the database as the migrator role", async () => {
        const databases = await readDatabases(<PlanetScale {...PARAMS} />);

        const { variables, secrets } = databases.getSetupSettings();
        expect(variables).toMatchObject({
            WEBINY_PG_SETUP_PORT: "5432",
            WEBINY_PG_SETUP_USER: "webiny_migrator.abc123def456"
        });
        expect(secrets.WEBINY_PG_SETUP_PASSWORD).toBe("migrator-role-test-password");
    });

    it("keeps every migrator password and role out of the API's settings", async () => {
        const databases = await readDatabases(
            <>
                <PlanetScale {...PARAMS} />
                <TenantStoragePlanetScale {...S1_PARAMS} />
            </>
        );

        const api = JSON.stringify(databases.getApiSettings());
        expect(api).toContain("s1-app-test-password");
        expect(api).not.toContain("migrator");

        const setup = JSON.stringify(databases.getSetupSettings());
        expect(setup).toContain("migrator-role-test-password");
        expect(setup).toContain("s1-migrator-test-password");
    });

    it("puts no password into the project's env vars or build params", async () => {
        const config = await render(
            <>
                <PlanetScale {...PARAMS} />
                <TenantStoragePlanetScale {...S1_PARAMS} />
            </>
        );

        expect(config["Project/EnvVar"]).toBeUndefined();
        expect(JSON.stringify(config["Api/BuildParam"])).not.toContain("password");
    });

    it("takes its own pool size, which tenant storages get too", async () => {
        const databases = await readDatabases(
            <>
                <PlanetScale {...PARAMS} poolSize={9} />
                <TenantStoragePlanetScale {...S1_PARAMS} />
            </>
        );

        const { variables, secrets } = databases.getApiSettings();
        const [entry] = JSON.parse(secrets.WEBINY_TENANT_STORAGES);
        expect(variables.WEBINY_PG_POOL_MAX).toBe("9");
        expect(entry.connection.WEBINY_PG_POOL_MAX).toBe("9");
    });

    it("runs on a tenant storage marked as the default, with no main storage", async () => {
        const databases = await readDatabases(
            <TenantStoragePlanetScale {...S1_PARAMS} default={true} />
        );

        const { variables, secrets } = databases.getApiSettings();
        const [entry] = JSON.parse(secrets.WEBINY_TENANT_STORAGES);
        expect(variables).toEqual({});
        expect(entry).toMatchObject({ id: "s1", default: true, retired: false });
    });

    it("runs the API in the region the host names, or the one the config sets", async () => {
        const fromHost = await readDatabases(<PlanetScale {...PARAMS} />);
        expect(fromHost.getRegion()).toBe("aws:eu-central-1");

        const host = "db.example.com";
        const unknown = await readDatabases(<PlanetScale {...PARAMS} host={host} />);
        expect(() => unknown.getRegion()).toThrow("Set its `region`");

        const set = await readDatabases(
            <PlanetScale {...PARAMS} host={host} region="gcp:us-east4" />
        );
        expect(set.getRegion()).toBe("gcp:us-east4");
    });

    it("reports a host that isn't set, instead of failing to read its region", async () => {
        const host = undefined as unknown as string;

        const main = await render(<PlanetScale {...PARAMS} host={host} />);
        expect(planetScaleParamsSchema.safeParse(main["Infra/PlanetScale"]).error?.issues).toEqual([
            expect.objectContaining({ path: ["host"] })
        ]);

        const storage = await render(<TenantStoragePlanetScale {...S1_PARAMS} host={host} />);
        const [params] = asArray(storage["Infra/TenantStorage/PlanetScale"]);
        expect(tenantStoragePlanetScaleParamsSchema.safeParse(params).error?.issues).toEqual([
            expect.objectContaining({ path: ["host"] })
        ]);
    });

    it("names a tenant storage by its id in messages", async () => {
        const config = await render(<TenantStoragePlanetScale {...S1_PARAMS} />);
        const [params] = asArray(config["Infra/CloudflareTenantStorage"]);
        expect(params.component).toBe('<Infra.Core.TenantStorage.PlanetScale id="s1">');
    });

    it("counts the storages of one branch against its PgBouncer's 400 clients", async () => {
        const objects = ApiObjectCount.fromEnv({});
        const main = <PlanetScale {...PARAMS} poolSize={25} />;

        const oneBranch = await readDatabases(
            <>
                {main}
                <TenantStoragePlanetScale {...S1_PARAMS} />
            </>
        );
        expect(() => oneBranch.assertPoolsFit(objects)).toThrow(
            'could open 438 connections to the PgBouncer of the PlanetScale branch "abc123def456", which accepts 400'
        );

        const twoBranches = await readDatabases(
            <>
                {main}
                <TenantStoragePlanetScale {...S1_PARAMS} branchId="another" />
            </>
        );
        expect(() => twoBranches.assertPoolsFit(objects)).not.toThrow();
    });

    it("refuses two storages in one schema of a branch before the API is built", async () => {
        const config = await render(
            <>
                <PlanetScale {...PARAMS} />
                <TenantStoragePlanetScale {...S1_PARAMS} schema="webiny" />
            </>
        );
        const hooks = asArray(config["Api/BeforeBuild"]).map((hook: { src: string }) => hook.src);
        expect(hooks).toContainEqual(
            expect.stringContaining("ValidatePlanetScaleBeforeApiBuild.js")
        );
        expect(hooks).toContainEqual(expect.stringContaining("ValidateDatabasesBeforeApiBuild.js"));

        const hook = new ValidatePlanetScaleBeforeApiBuildImpl({
            execute: async () => toProjectConfig(config)
        } as unknown as GetProjectConfigService.Interface);
        await expect(hook.execute()).rejects.toThrow('both use the schema "webiny"');
    });

    it("renders none of the AWS or standalone parts", async () => {
        const config = await render(
            <>
                <PlanetScale {...PARAMS} />
                <TenantStoragePlanetScale {...S1_PARAMS} />
            </>
        );

        for (const type of [
            "Infra/Postgres",
            "Infra/TenantStorage/Postgres",
            "Infra/ExternalPostgres",
            "Infra/ExternalTenantStorage",
            "Api/Pulumi",
            "Api/BeforeDeploy",
            "Core/BeforeDeploy"
        ]) {
            expect(config[type]).toBeUndefined();
        }
        expect(config["Project/HeadlessCmsPg"]).toBeDefined();
        expect(config["Project/AcoPg"]).toBeDefined();
    });
});
