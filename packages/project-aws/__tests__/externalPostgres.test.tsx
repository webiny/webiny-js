import React from "react";
import path from "path";
import fs from "fs";
import os from "os";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import type { PulumiAppModuleDefinition } from "@webiny/pulumi";
import type {
    GetApp,
    GetProjectConfigService,
    ProjectSdkParamsService,
    UiService
} from "@webiny/project/abstractions/index.js";
import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/ExternalPostgres.js";
import { AuroraPostgresConfig } from "~/pulumi/apps/extensions/AuroraPostgresConfig.js";
import { ExternalPostgresConfig } from "~/pulumi/apps/extensions/ExternalPostgresConfig.js";
import { PostgresDatabaseConfig } from "~/pulumi/apps/extensions/PostgresDatabaseConfig.js";
import { getDefaultStorageFamily } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";
import { ApiSchemaSetup } from "~/pulumi/apps/api/ApiSchemaSetup.js";
import { ApiGraphql } from "~/pulumi/apps/api/ApiGraphql.js";
import { AddCorePostgresImpl } from "~/extensions/Postgres/AddCorePostgres.js";
import { CopyPgModulesOnlyAfterApiBuildImpl } from "~/extensions/Postgres/CopyPgModulesOnlyAfterApiBuild.js";
import { RDS_CA_BUNDLE_FILE } from "~/extensions/Postgres/rdsCaBundle.js";
import { RefuseApiWatchWithPostgresImpl } from "~/extensions/ProjectAws/RefuseApiWatchWithPostgres.js";
import { renderAwsConfig, toProjectConfig, useHostingType } from "./renderAwsConfig.js";

// knex and pg are copied by `copyPgRuntimeModules`, which has its own tests.
vi.mock("~/extensions/Postgres/copyPgRuntimeModules.js", () => ({
    copyPgRuntimeModules: async () => ({ packages: [], files: 0 })
}));

/**
 * `ExternalPostgres`: the API runs on a Postgres database Webiny doesn't create. A Postgres
 * provider's extension renders it and brings the rest (the functions' connection, its secrets, its
 * checks); the core and api apps only give it what every Postgres database needs.
 */

const PARAMS = { storageFamily: "Acme Postgres", poolSize: 6 };
const EXTERNAL = new ExternalPostgresConfig(PARAMS);

const asArray = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []);

const fileNames = (config: Record<string, any>, type: string) =>
    asArray(config[type]).map((hook: { src: string }) => hook.src.split("/").pop());

const renderExternal = async () => {
    const restore = useHostingType("aws");
    try {
        return await renderAwsConfig(<ExternalPostgres {...PARAMS} />);
    } finally {
        restore();
    }
};

const configService = (config: Record<string, any>) =>
    ({
        execute: async () => toProjectConfig(config)
    }) as unknown as GetProjectConfigService.Interface;

describe("an external Postgres database in the project config", () => {
    it("sets the pg database setup, the Postgres handlers and knex + pg, and adds nothing to the core app", async () => {
        const config = await renderExternal();

        expect(config["Project/DatabaseSetup"]).toEqual({ setupName: "pg" });
        expect(config["Infra/ExternalPostgres"]).toEqual(PARAMS);
        expect(fileNames(config, "Project/Decorator")).toEqual(["ReplaceApiLambdaFnHandlers.js"]);
        expect(fileNames(config, "Api/AfterBuild")).toEqual(["CopyPgModulesOnlyAfterApiBuild.js"]);
        expect(fileNames(config, "Core/Pulumi")).toEqual([]);
        expect(fileNames(config, "Core/BeforeDeploy")).toEqual([]);
    });

    it("is reported as an external database, with its pool size and name", async () => {
        const config = toProjectConfig(await renderExternal());

        const postgres = PostgresDatabaseConfig.fromExtension(config);
        expect(postgres).toBeInstanceOf(ExternalPostgresConfig);
        expect(postgres).toEqual(EXTERNAL);
        expect(postgres?.isExternal()).toBe(true);
        expect(postgres?.usesCoreCluster()).toBe(false);
        expect(getDefaultStorageFamily(config)).toBe("Acme Postgres");
    });

    it("leaves Aurora reported as before", () => {
        const aurora = PostgresDatabaseConfig.fromExtension(
            toProjectConfig({ "Infra/AuroraPostgresCluster": {} })
        );
        expect(aurora).toBeInstanceOf(AuroraPostgresConfig);
        expect(aurora?.isExternal()).toBe(false);
        expect(aurora?.usesCoreCluster()).toBe(true);
    });
});

describe("the core app with an external Postgres database", () => {
    it("adds no cluster, RDS Proxy or outputs", async () => {
        const added: unknown[] = [];
        const app = {
            env: { isProduction: true },
            addModule: (def: unknown) => added.push(def),
            addOutputs: (outputs: unknown) => added.push(outputs),
            getModule: () => undefined
        };

        await new AddCorePostgresImpl(configService(await renderExternal())).execute(app as never);

        expect(added).toEqual([]);
    });
});

describe("the api app with an external Postgres database", () => {
    /* `ApiSchemaSetup` as `createApiPulumiApp` adds it: no core cluster, no tenant storages. */
    const addSchemaSetup = () => {
        const resources: Array<{ type: unknown; name: string; config: any; opts: any }> = [];
        const graphql = {
            role: { output: { id: pulumi.output("api-lambda-role.id") } },
            functions: {
                graphql: {
                    config: {
                        clone: () => ({ environment: { variables: { DB_TABLE: "" } } })
                    }
                }
            }
        };
        const app = {
            addResource(type: unknown, resource: { name: string; config: any; opts?: any }) {
                const recorded = { type, ...resource, opts: resource.opts || {} };
                resources.push(recorded);
                return { ...recorded, output: { name: pulumi.output(`${resource.name}.name`) } };
            },
            getModule(def: unknown) {
                expect(def).toBe(ApiGraphql);
                return graphql;
            }
        };
        const module = (ApiSchemaSetup as PulumiAppModuleDefinition<any, any>).run(app as never, {
            serviceManifests: [],
            trigger: "deploy-1"
        });
        return { module, resources };
    };

    it("adds the schema-setup function and invokes it, with no cluster secret to read", () => {
        const { module, resources } = addSchemaSetup();

        expect(resources.map(resource => resource.name)).toEqual(["schema-setup", "schema-setup"]);
        expect(resources.filter(resource => resource.type === aws.iam.RolePolicy)).toEqual([]);
        expect(module.secretPolicy).toBeUndefined();
        expect(module.invocation.opts.dependsOn).toEqual([]);
    });

    it("gives the web function its pool, but not the RDS CA bundle", () => {
        expect(PostgresDatabaseConfig.webFunctionEnv(EXTERNAL)).toEqual({
            WEBINY_PG_POOL_MAX: "6"
        });
    });

    it("still gives the web function the RDS CA bundle for Aurora tenant storages", () => {
        expect(PostgresDatabaseConfig.webFunctionEnv(EXTERNAL, { tenantStorages: true })).toEqual({
            WEBINY_PG_POOL_MAX: "6",
            NODE_EXTRA_CA_CERTS: expect.any(String)
        });
    });
});

describe("the api build with an external Postgres database", () => {
    let workspace: string;

    beforeEach(() => {
        workspace = fs.mkdtempSync(path.join(os.tmpdir(), "external-pg-"));
    });

    afterEach(() => {
        fs.rmSync(workspace, { recursive: true, force: true });
    });

    const pathModel = (folder: string): unknown => ({
        join: (name: string) => pathModel(path.join(folder, name)),
        toString: () => folder
    });

    const build = async (config: Record<string, any>) => {
        const graphql = path.join(workspace, "graphql");
        fs.mkdirSync(path.join(graphql, "build"), { recursive: true });
        fs.mkdirSync(path.join(graphql, "build-web"), { recursive: true });

        const getApp = {
            execute: () => ({ paths: { workspaceFolder: pathModel(workspace) } })
        } as unknown as GetApp.Interface;
        const ui = { info: () => {} } as unknown as UiService.Interface;
        await new CopyPgModulesOnlyAfterApiBuildImpl(getApp, ui, configService(config)).execute();

        return {
            build: fs.readdirSync(path.join(graphql, "build")),
            buildWeb: fs.readdirSync(path.join(graphql, "build-web"))
        };
    };

    it("puts no RDS CA bundle into the web function's bundle", async () => {
        const copied = await build(await renderExternal());

        expect(copied.buildWeb).toEqual([]);
        expect(copied.build).toEqual([]);
    });

    it("puts the RDS CA bundle the web function's env points at into its bundle for Aurora tenant storages", async () => {
        const config = {
            ...(await renderExternal()),
            "Infra/TenantStorage/AuroraPostgres": [{ id: "eu", label: "EU" }]
        };
        expect(
            PostgresDatabaseConfig.webFunctionEnv(EXTERNAL, { tenantStorages: true })
        ).toHaveProperty("NODE_EXTRA_CA_CERTS");

        const copied = await build(config);

        expect(copied.buildWeb).toEqual([RDS_CA_BUNDLE_FILE]);
        expect(copied.build).toEqual([]);
    });
});

describe("watching the API with an external Postgres database", () => {
    it("is left to the database's provider: the Aurora check doesn't refuse it", async () => {
        const hook = new RefuseApiWatchWithPostgresImpl(configService(await renderExternal()), {
            get: () => ({ env: "dev" })
        } as unknown as ProjectSdkParamsService.Interface);

        await expect(hook.execute()).resolves.toBeUndefined();
    });
});
