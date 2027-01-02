import React from "react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GracefulError } from "@webiny/project";
import { ApiBeforeBuild } from "@webiny/project/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { ApiObjectCount } from "~/index.js";
import { CloudflareDatabases } from "~/index.js";
import { CloudflarePostgres } from "~/index.js";
import { CloudflareTenantStorage } from "~/index.js";
import { ValidateDatabasesBeforeApiBuild } from "~/hooks/ValidateDatabasesBeforeApiBuild.js";
import { renderProjectConfig } from "./renderDatabases.js";

const MAIN = {
    component: "<Infra.Core.Acme />",
    family: "Acme Postgres",
    host: "db.acme.example",
    database: "postgres",
    schema: "webiny",
    api: { port: 6432, user: "app", password: "app-password" },
    setup: { port: 5432, user: "migrator", password: "migrator-password" },
    poolSize: 5,
    pooler: { id: "acme/one", name: "Acme's pooler", maxClients: 400 },
    region: "aws:eu-central-1"
};

const TENANT = {
    ...MAIN,
    id: "s1",
    label: "S1",
    component: `<Infra.Core.TenantStorage.Acme id="s1">`,
    schema: "webiny_s1",
    api: { port: 6432, user: "s1_app", password: "s1-app-password" },
    setup: { port: 5432, user: "s1_migrator", password: "s1-migrator-password" }
};

const read = async (children: React.ReactNode): Promise<CloudflareDatabases> => {
    const projectConfig = await renderProjectConfig(children);
    return CloudflareDatabases.fromProjectConfig(projectConfig);
};

describe("the databases of a Cloudflare project", () => {
    beforeEach(() => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", "cloudflare");
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    it("give the API its own connection, with the password as a secret", async () => {
        const databases = await read(<CloudflarePostgres {...MAIN} />);

        expect(databases.getApiSettings()).toEqual({
            variables: {
                WEBINY_PG_HOST: "db.acme.example",
                WEBINY_PG_PORT: "6432",
                WEBINY_PG_USER: "app",
                WEBINY_PG_DATABASE: "postgres",
                WEBINY_PG_SCHEMA: "webiny",
                WEBINY_PG_SSL: "true",
                WEBINY_PG_POOL_MAX: "5"
            },
            secrets: { WEBINY_PG_PASSWORD: "app-password" }
        });
    });

    it("give the setup Worker the schema setup's connection on top of the API's", async () => {
        const databases = await read(<CloudflarePostgres {...MAIN} />);

        const api = databases.getApiSettings();
        expect(databases.getSetupSettings()).toEqual({
            variables: {
                ...api.variables,
                WEBINY_PG_SETUP_PORT: "5432",
                WEBINY_PG_SETUP_USER: "migrator"
            },
            secrets: { ...api.secrets, WEBINY_PG_SETUP_PASSWORD: "migrator-password" }
        });
    });

    it("keep the schema setup's user and password of every storage from the API", async () => {
        const databases = await read(
            <>
                <CloudflarePostgres {...MAIN} />
                <CloudflareTenantStorage {...TENANT} />
            </>
        );

        const api = JSON.stringify(databases.getApiSettings());
        expect(api).toContain("s1-app-password");
        expect(api).not.toContain("migrator");

        const { secrets } = databases.getSetupSettings();
        const [entry] = JSON.parse(secrets.WEBINY_TENANT_STORAGES);
        expect(entry.connection).toMatchObject({
            WEBINY_PG_USER: "s1_app",
            WEBINY_PG_SETUP_PORT: "5432",
            WEBINY_PG_SETUP_USER: "s1_migrator",
            WEBINY_PG_SETUP_PASSWORD: "s1-migrator-password"
        });
    });

    it("give every storage the default storage's pool size", async () => {
        const databases = await read(
            <>
                <CloudflarePostgres {...MAIN} poolSize={7} />
                <CloudflareTenantStorage {...TENANT} poolSize={3} />
            </>
        );

        const { secrets } = databases.getApiSettings();
        const [entry] = JSON.parse(secrets.WEBINY_TENANT_STORAGES);
        expect(entry.connection.WEBINY_PG_POOL_MAX).toBe("7");
    });

    it("run on a tenant storage marked as the default, with no main storage", async () => {
        const databases = await read(
            <>
                <CloudflareTenantStorage {...TENANT} id="s0" region="gcp:us-east4" />
                <CloudflareTenantStorage {...TENANT} default={true} region="azure:westeurope" />
            </>
        );

        const { variables, secrets } = databases.getApiSettings();
        const entries: { id: string; default?: boolean }[] = JSON.parse(
            secrets.WEBINY_TENANT_STORAGES
        );
        expect(variables).toEqual({});
        expect(Object.keys(secrets)).toEqual(["WEBINY_TENANT_STORAGES"]);
        expect(entries.map(entry => [entry.id, entry.default])).toEqual([
            ["s0", undefined],
            ["s1", true]
        ]);
        expect(databases.getRegion()).toBe("azure:westeurope");
    });

    it("refuse a config without a default storage", async () => {
        await expect(read(<CloudflareTenantStorage {...TENANT} />)).rejects.toThrow(
            "No database configured."
        );
    });

    it("refuse two main storages", async () => {
        const two = (
            <>
                <CloudflarePostgres {...MAIN} />
                <CloudflarePostgres {...MAIN} component="<Infra.Core.Other />" />
            </>
        );
        await expect(read(two)).rejects.toThrow("your config declares");
    });

    it("are refused in a project of another hosting type", async () => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", "aws");
        await expect(read(<CloudflarePostgres {...MAIN} />)).rejects.toThrow(
            "only available in Cloudflare projects"
        );
    });

    describe("before the API is built", () => {
        const check = async (children: React.ReactNode): Promise<void> => {
            const projectConfig = await renderProjectConfig(children);
            const container = new Container();
            container.registerInstance(GetProjectConfigService, {
                execute: async () => projectConfig
            });
            container.register(ValidateDatabasesBeforeApiBuild);
            const hook = container.resolve(ApiBeforeBuild);
            await hook.execute({ name: "api" } as ApiBeforeBuild.Params);
        };

        it("are accepted when the region is known and the pools fit", async () => {
            await expect(check(<CloudflarePostgres {...MAIN} />)).resolves.toBeUndefined();
        });

        it("are refused when nothing says where the default storage runs", async () => {
            const { region, ...withoutRegion } = MAIN;
            expect(region).toBeDefined();

            await expect(check(<CloudflarePostgres {...withoutRegion} />)).rejects.toThrow(
                "Can't tell which cloud region the database of <Infra.Core.Acme /> runs in"
            );
        });

        /*
         * Three objects and the one for background tasks, twice during a deploy: 8 pools. The setup
         * Worker adds one pool to the default storage, and 12 connections to measure distances.
         */
        it("are refused when a deploy could open more connections than the pooler accepts", async () => {
            const limit = 8 * 5 + 5 + 12;
            const pooler = { ...MAIN.pooler, maxClients: limit };
            await expect(
                check(<CloudflarePostgres {...MAIN} pooler={pooler} />)
            ).resolves.toBeUndefined();

            const smaller = { ...MAIN.pooler, maxClients: limit - 1 };
            await expect(check(<CloudflarePostgres {...MAIN} pooler={smaller} />)).rejects.toThrow(
                `could open ${limit} connections to Acme's pooler`
            );
        });

        // The setup Worker also reads each tenant storage once: 57 for the default one, 40 + 1 here.
        it("count together when they share a pooler, and apart when they don't", async () => {
            const pooler = { ...MAIN.pooler, maxClients: 60 };
            const main = <CloudflarePostgres {...MAIN} pooler={pooler} />;

            const shared = <CloudflareTenantStorage {...TENANT} pooler={pooler} />;
            await expect(
                check(
                    <>
                        {main}
                        {shared}
                    </>
                )
            ).rejects.toThrow("could open 98 connections");

            const other = { ...pooler, id: "acme/two" };
            const apart = <CloudflareTenantStorage {...TENANT} pooler={other} />;
            await expect(
                check(
                    <>
                        {main}
                        {apart}
                    </>
                )
            ).resolves.toBeUndefined();
        });

        it("are counted for the number of API objects the project sets", async () => {
            const pooler = { ...MAIN.pooler, maxClients: 60 };
            vi.stubEnv("WEBINY_API_OBJECT_COUNT", "4");

            await expect(check(<CloudflarePostgres {...MAIN} pooler={pooler} />)).rejects.toThrow(
                "could open 67 connections"
            );
        });

        it("are refused with a readable error when that number is wrong", async () => {
            vi.stubEnv("WEBINY_API_OBJECT_COUNT", "13");

            const result = check(<CloudflarePostgres {...MAIN} />);
            await expect(result).rejects.toBeInstanceOf(GracefulError);
            await expect(result).rejects.toThrow("WEBINY_API_OBJECT_COUNT");
        });

        // Each on its own pooler, so only the size of their settings can be wrong. "é" is two bytes.
        it("are refused when the tenant storages don't fit in one secret", async () => {
            const withLabel = (label: string) => (
                <>
                    <CloudflarePostgres {...MAIN} />
                    <CloudflareTenantStorage
                        {...TENANT}
                        label={label}
                        pooler={{ ...TENANT.pooler, id: "acme/two" }}
                    />
                </>
            );
            const databases = await read(withLabel("é"));
            const { secrets } = databases.getSetupSettings();
            const free = 5120 - Buffer.byteLength(secrets.WEBINY_TENANT_STORAGES);

            const largest = `é${"x".repeat(free)}`;
            await expect(check(withLabel(largest))).resolves.toBeUndefined();
            await expect(check(withLabel(`${largest}x`))).rejects.toThrow(
                "WEBINY_TENANT_STORAGES would be 5121 bytes, and Cloudflare accepts 5120"
            );
        });
    });
});

describe("ApiObjectCount", () => {
    it("is three, unless the project sets another number", () => {
        expect(ApiObjectCount.fromEnv({}).count).toBe(3);
        expect(ApiObjectCount.fromEnv({ WEBINY_API_OBJECT_COUNT: "5" }).count).toBe(5);
    });

    it.each(["0", "13", "2.5", "many"])("refuses %s", value => {
        const fromEnv = () => ApiObjectCount.fromEnv({ WEBINY_API_OBJECT_COUNT: value });
        expect(fromEnv).toThrow("WEBINY_API_OBJECT_COUNT");
    });
});
