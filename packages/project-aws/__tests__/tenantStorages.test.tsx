import React from "react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import type { GetProductionEnvironments } from "@webiny/project/abstractions/index.js";
import type { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import type { UiService } from "@webiny/project/abstractions/index.js";
import type { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { AuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { Vpc } from "@webiny/project-extensions-aws/extensions/index.js";
import { OpenSearch } from "~/extensions/OpenSearch.js";
import { CoreVpc } from "~/pulumi/apps/core/CoreVpc.js";
import { getDefaultStorageFamily } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";
import { getTenantStoragesFromExtension } from "~/pulumi/apps/extensions/getTenantStoragesFromExtension.js";
import { estimateTenantStoragesEnvSize } from "~/extensions/ProjectAws/TenantStorages/ValidateTenantStoragesBeforeCoreDeploy.js";
import { TENANT_STORAGES_ENV_BUDGET } from "~/extensions/ProjectAws/TenantStorages/ValidateTenantStoragesBeforeCoreDeploy.js";
import { ValidateTenantStoragesBeforeCoreDeployImpl } from "~/extensions/ProjectAws/TenantStorages/ValidateTenantStoragesBeforeCoreDeploy.js";
import { getTenantStoragesLambdaEnv } from "~/pulumi/apps/api/ApiSchemaSetup.js";
import { TENANT_STORAGES_ENV } from "~/pulumi/apps/api/ApiSchemaSetup.js";
import { EnsureStoragesNotRemovedImpl } from "~/extensions/ProjectAws/TenantStorages/EnsureStoragesNotRemoved.js";
import { addTenantStorageClusters } from "~/extensions/ProjectAws/TenantStorages/AddTenantStorages.js";
import type { CorePulumiApp } from "~/pulumi/apps/core/createCorePulumiApp.js";
import { renderAwsConfig } from "./renderAwsConfig.js";
import { toProjectConfig } from "./renderAwsConfig.js";
import { useHostingType } from "./renderAwsConfig.js";

/* Resolves a Pulumi output (or a plain value) outside of a deployment. */
const resolve = <T,>(value: pulumi.Input<T>): Promise<T> => {
    return new Promise(done => pulumi.output(value).apply(done as (value: unknown) => void));
};

const asArray = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []);

const getProjectConfigService = (projectConfig: IProjectConfigModel) =>
    ({ execute: async () => projectConfig }) as unknown as GetProjectConfigService.Interface;

/* GracefulError keeps the short reason as its cause and the "what to change" text as its message. */
const failure = async (promise: Promise<unknown>) => {
    try {
        await promise;
    } catch (error) {
        const graceful = error as Error & { cause?: Error };
        return { reason: graceful.cause?.message ?? graceful.message, message: graceful.message };
    }
    throw new Error("Expected the check to fail, and it passed.");
};

describe("<Infra.TenantStorage.AuroraPostgres> in an AWS project", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("aws");
    });

    afterEach(() => {
        restoreHostingType();
    });

    /** Renders a config and returns it as the project config model the deploy reads. */
    const render = async (children: React.ReactNode) => {
        return toProjectConfig(await renderAwsConfig(children));
    };

    /** The storages line and the validation, as `deploy core` runs them before Pulumi. */
    const validate = async (projectConfig: IProjectConfigModel, env = "dev") => {
        const lines: string[] = [];
        const hook = new ValidateTenantStoragesBeforeCoreDeployImpl(
            getProjectConfigService(projectConfig),
            { get: () => ({ env }) } as unknown as ProjectSdkParamsService.Interface,
            {
                execute: async () => ["prod", "production"]
            } as unknown as GetProductionEnvironments.Interface,
            { info: (line: string) => lines.push(line) } as unknown as UiService.Interface
        );
        await hook.execute();
        return lines;
    };

    describe("the declaration", () => {
        it("declares several storages, with the cluster's defaults, and adds the Postgres CMS and folders", async () => {
            const config = await renderAwsConfig(
                <>
                    <TenantStorageAuroraPostgres id="pg-eu" label="Postgres EU" />
                    <TenantStorageAuroraPostgres
                        id="pg-us"
                        label="Postgres US"
                        retired
                        minCapacity={1}
                        maxCapacity={8}
                        rdsProxy
                    />
                </>
            );

            expect(getTenantStoragesFromExtension(toProjectConfig(config))).toEqual([
                {
                    id: "pg-eu",
                    label: "Postgres EU",
                    retired: false,
                    family: "Aurora Postgres",
                    component: "<Infra.TenantStorage.AuroraPostgres>",
                    minCapacity: 0.5,
                    maxCapacity: 16,
                    readers: 0,
                    rdsProxy: false
                },
                {
                    id: "pg-us",
                    label: "Postgres US",
                    retired: true,
                    family: "Aurora Postgres",
                    component: "<Infra.TenantStorage.AuroraPostgres>",
                    minCapacity: 1,
                    maxCapacity: 8,
                    readers: 0,
                    rdsProxy: true
                }
            ]);
            const apiExtensions = asArray(config["Api/Extension"]).map((ext: { src: string }) =>
                ext.src.split("/").pop()
            );
            // Each declaration renders them; the api build imports each file once into extensions.ts.
            expect([...new Set(apiExtensions)]).toEqual([
                "HeadlessCmsPgExtension.js",
                "AcoPgExtension.js"
            ]);
            // Not the default storage: the database setup stays DynamoDB.
            expect(config["Project/DatabaseSetup"]).toEqual({ setupName: "ddb" });
        });

        it("names the default storage by the database setup the config picks", async () => {
            expect(getDefaultStorageFamily(await render(null))).toBe("DynamoDB");
            expect(getDefaultStorageFamily(await render(<OpenSearch enabled />))).toBe(
                "DynamoDB + OpenSearch"
            );
            expect(getDefaultStorageFamily(await render(<AuroraPostgres />))).toBe(
                "Aurora Postgres"
            );
        });
    });

    describe("the storages line", () => {
        it("names the default storage's family with root on it, and each storage with its id and label", async () => {
            const storages = (
                <>
                    <Vpc enabled />
                    <TenantStorageAuroraPostgres id="pg-eu" label="Postgres EU" />
                    <TenantStorageAuroraPostgres id="pg-old" label="Postgres old" retired />
                </>
            );
            const storagesPart = `pg-eu = Aurora Postgres "Postgres EU"; pg-old = Aurora Postgres "Postgres old" (retired)`;

            expect(await validate(await render(storages))).toEqual([
                `Storages: default = DynamoDB (root); ${storagesPart}`
            ]);
            expect(
                await validate(
                    await render(
                        <>
                            <OpenSearch enabled />
                            {storages}
                        </>
                    )
                )
            ).toEqual([`Storages: default = DynamoDB + OpenSearch (root); ${storagesPart}`]);
            expect(
                await validate(
                    await render(
                        <>
                            <AuroraPostgres />
                            {storages}
                        </>
                    )
                )
            ).toEqual([`Storages: default = Aurora Postgres (root); ${storagesPart}`]);
        });

        it("prints the default storage alone without declarations", async () => {
            expect(await validate(await render(null))).toEqual([
                "Storages: default = DynamoDB (root)"
            ]);
        });
    });

    describe("the checks before deploy core", () => {
        it.each([
            ["default", /can't use the id "default"/],
            ["PG_EU", /isn't a lowercase slug/],
            ["storage-with-a-very-long-id", /longer than 20 characters/]
        ])("refuses the id %s", async (id, message) => {
            const result = await failure(
                validate(
                    await render(
                        <>
                            <Vpc enabled />
                            <TenantStorageAuroraPostgres id={id} label="A storage" />
                        </>
                    )
                )
            );
            expect(result.message).toMatch(message);
            expect(result.message).toContain("<Infra.TenantStorage.AuroraPostgres>");
        });

        it("refuses two storages with one id", async () => {
            const result = await failure(
                validate(
                    await render(
                        <>
                            <Vpc enabled />
                            <TenantStorageAuroraPostgres id="pg-eu" label="One" />
                            <TenantStorageAuroraPostgres id="pg-eu" label="Two" />
                        </>
                    )
                )
            );
            expect(result.message).toContain(`both have the id "pg-eu"`);
        });

        it("needs a VPC outside production, and says to add one", async () => {
            const result = await failure(
                validate(
                    await render(<TenantStorageAuroraPostgres id="pg-eu" label="Postgres EU" />)
                )
            );
            expect(result.reason).toBe("Cannot deploy Postgres without a VPC.");
            expect(result.message).toContain("<Infra.TenantStorage.AuroraPostgres>");
            expect(result.message).toContain("<Infra.Vpc enabled />");
        });

        it("estimates the storages env no smaller than the one the API functions get", () => {
            const storage = {
                id: "pg-eu",
                label: "Postgres EU",
                retired: false,
                pgProxyHost:
                    "wby-storage-pg-eu-pg-proxy-a1b2c3d.proxy-c1a2b3c4d5e6.eu-central-1.rds.amazonaws.com",
                pgWriterHost:
                    "wby-storage-pg-eu-pg-db-a1b2c3d.cluster-c1a2b3c4d5e6.eu-central-1.rds.amazonaws.com",
                pgReaderHost:
                    "wby-storage-pg-eu-pg-db-a1b2c3d.cluster-ro-c1a2b3c4d5e6.eu-central-1.rds.amazonaws.com",
                pgPort: 5432,
                pgDatabase: "webiny",
                pgUser: "webiny",
                pgSecretArn:
                    "arn:aws:secretsmanager:eu-central-1:123456789012:secret:wby-storage-pg-eu-pg-db-a1b2c3d-AbCdEf"
            };
            const actual = Buffer.byteLength(
                TENANT_STORAGES_ENV + getTenantStoragesLambdaEnv([storage, storage])
            );

            expect(estimateTenantStoragesEnvSize([storage, storage])).toBeGreaterThanOrEqual(
                actual
            );
        });

        it("refuses more storages than the API functions' environment can carry, before any is created", async () => {
            const declare = (count: number) =>
                render(
                    <>
                        <Vpc enabled />
                        {Array.from({ length: count }, (_, index) => (
                            <TenantStorageAuroraPostgres
                                key={index}
                                id={`pg-${index}`}
                                label={`Postgres ${index}`}
                            />
                        ))}
                    </>
                );

            await expect(validate(await declare(3))).resolves.toHaveLength(1);

            const result = await failure(validate(await declare(8)));
            expect(result.message).toContain("8 declared storages don't fit");
            expect(result.message).toContain(`at most ${TENANT_STORAGES_ENV_BUDGET}`);
            expect(result.message).toContain("<Infra.TenantStorage.AuroraPostgres>");
        });

        it("passes in production, which has a VPC by default, and with OpenSearch", async () => {
            const config = await render(
                <>
                    <OpenSearch enabled />
                    <TenantStorageAuroraPostgres id="pg-eu" label="Postgres EU" />
                </>
            );
            await expect(validate(config, "prod")).resolves.toHaveLength(1);
        });
    });

    describe("the deploy guard", () => {
        /** `EnsureStoragesNotRemoved` with the core's previous `storages` output. */
        const warnings: string[] = [];

        beforeEach(() => {
            warnings.length = 0;
        });

        const guardHook = (
            coreOutput: Record<string, unknown> | null,
            projectConfig: IProjectConfigModel,
            env: string
        ) => {
            return new EnsureStoragesNotRemovedImpl(
                { execute: async () => coreOutput } as unknown as CoreStackOutputService.Interface,
                getProjectConfigService(projectConfig),
                { get: () => ({ env }) } as unknown as ProjectSdkParamsService.Interface,
                {
                    execute: async () => ["prod", "production"]
                } as unknown as GetProductionEnvironments.Interface,
                {
                    warning: (line: string) => warnings.push(line)
                } as unknown as UiService.Interface
            );
        };

        const guard = async (
            deployed: Array<{ id: string; retired?: boolean }> | undefined,
            children: React.ReactNode,
            env = "dev"
        ) => {
            const coreOutput = deployed === undefined ? null : { storages: deployed };
            return guardHook(coreOutput, await render(children), env).execute();
        };

        const PG_EU = <TenantStorageAuroraPostgres id="pg-eu" label="Postgres EU" />;

        it("stops the deploy when a deployed storage that wasn't retired is removed, naming it", async () => {
            const result = await failure(guard([{ id: "pg-eu", retired: false }], null));

            expect(result.reason).toBe("Storage `pg-eu` was removed but not retired.");
            expect(result.message).toContain("<Infra.TenantStorage.AuroraPostgres>");
            expect(result.message).toContain("retired");
            expect(result.message).toContain("In production its cluster stays protected");
        });

        it("names every removed storage", async () => {
            const result = await failure(
                guard(
                    [
                        { id: "pg-eu", retired: false },
                        { id: "pg-us", retired: false },
                        { id: "pg-ap", retired: false }
                    ],
                    <TenantStorageAuroraPostgres id="pg-ap" label="Postgres AP" />
                )
            );
            expect(result.reason).toBe("Storages `pg-eu`, `pg-us` were removed but not retired.");
        });

        it("lets a storage that was retired when it was deployed be removed", async () => {
            await expect(guard([{ id: "pg-eu", retired: true }], null)).resolves.toBeUndefined();
            expect(warnings).toEqual([]);
        });

        it("warns in production that a removed retired storage's cluster must be unprotected by hand", async () => {
            await expect(
                guard([{ id: "pg-eu", retired: true }], null, "prod")
            ).resolves.toBeUndefined();

            expect(warnings).toHaveLength(1);
            expect(warnings[0]).toContain("`pg-eu`");
            expect(warnings[0]).toContain("pulumi state unprotect");
            expect(warnings[0]).toContain("deletion protection");
        });

        it("passes while every deployed storage is still declared, retired or not", async () => {
            await expect(guard([{ id: "pg-eu", retired: false }], PG_EU)).resolves.toBeUndefined();
            await expect(
                guard(
                    [{ id: "pg-eu", retired: false }],
                    <TenantStorageAuroraPostgres id="pg-eu" label="Postgres EU" retired />
                )
            ).resolves.toBeUndefined();
        });

        it("has nothing to compare on a first deploy, or a core deployed before storages", async () => {
            await expect(guard(undefined, null)).resolves.toBeUndefined();
            const hook = guardHook({ databaseSetup: "ddb" }, await render(null), "dev");
            await expect(hook.execute()).resolves.toBeUndefined();
        });
    });

    describe("the clusters", () => {
        interface RecordedResource {
            type: unknown;
            name: string;
            config: Record<string, any>;
            opts: Record<string, any>;
        }

        /* A stand-in for the core app that records what it is asked to create. */
        const createFakeCore = (isProduction: boolean) => {
            const resources: RecordedResource[] = [];
            const outputs: Record<string, unknown> = {};
            const coreVpc = {
                vpc: { output: { defaultSecurityGroupId: "sg-core-default" } },
                subnets: {
                    private: ["subnet-private-1", "subnet-private-2"].map(id => ({
                        output: { id }
                    }))
                }
            };
            const app = {
                env: { name: isProduction ? "prod" : "dev", isProduction },
                addResource(type: unknown, resource: Omit<RecordedResource, "type">) {
                    resources.push({ type, ...resource, opts: resource.opts || {} });
                    return {
                        output: new Proxy(
                            {},
                            { get: (_, prop) => `${resource.name}.${String(prop)}` }
                        )
                    };
                },
                getModule: (def: unknown) => (def === CoreVpc ? coreVpc : null),
                addOutputs(values: Record<string, unknown>) {
                    Object.assign(outputs, values);
                }
            };
            return { app: app as unknown as CorePulumiApp, resources, outputs };
        };

        const addStorages = async (children: React.ReactNode, isProduction = false) => {
            const fake = createFakeCore(isProduction);
            // The engine version is looked up in AWS: not here.
            const config = await render(
                <>
                    <Vpc enabled />
                    {children}
                </>
            );
            addTenantStorageClusters(fake.app, config, { getEngineVersion: () => "17.4" });
            return fake;
        };

        it("writes an empty list and creates nothing without declarations", async () => {
            const fake = await addStorages(null);
            expect(fake.resources).toEqual([]);
            expect(fake.outputs).toEqual({ storages: [] });
        });

        it("creates a cluster of its own for each storage, retired ones included, with names prefixed by its id", async () => {
            const fake = await addStorages(
                <>
                    <TenantStorageAuroraPostgres id="pg-eu" label="Postgres EU" rdsProxy />
                    <TenantStorageAuroraPostgres id="pg-old" label="Postgres old" retired />
                </>
            );

            const clusters = fake.resources.filter(resource => resource.type === aws.rds.Cluster);
            expect(clusters.map(cluster => cluster.name)).toEqual([
                "storage-pg-eu-pg-db",
                "storage-pg-old-pg-db"
            ]);
            const names = fake.resources.map(resource => resource.name);
            expect(names.every(name => name.startsWith("storage-pg-"))).toBe(true);
            expect(
                fake.resources.filter(resource => resource.type === aws.rds.Proxy).map(r => r.name)
            ).toEqual(["storage-pg-eu-pg-proxy"]);

            const [eu] = clusters;
            expect(eu.config).toMatchObject({
                vpcSecurityGroupIds: ["sg-core-default"],
                serverlessv2ScalingConfiguration: { minCapacity: 0.5, maxCapacity: 16 }
            });

            const storages = await resolve(fake.outputs.storages as pulumi.Output<unknown[]>);
            expect(storages).toEqual([
                expect.objectContaining({
                    id: "pg-eu",
                    label: "Postgres EU",
                    retired: false,
                    pgWriterHost: "storage-pg-eu-pg-db.endpoint",
                    pgProxyHost: "storage-pg-eu-pg-proxy.endpoint",
                    pgSecretArn: "storage-pg-eu-pg-db.arn"
                }),
                expect.objectContaining({
                    id: "pg-old",
                    retired: true,
                    pgWriterHost: "storage-pg-old-pg-db.endpoint",
                    pgProxyHost: undefined
                })
            ]);
        });

        it("protects each cluster in production as <Infra.AuroraPostgres /> does", async () => {
            const fake = await addStorages(
                <TenantStorageAuroraPostgres id="pg-eu" label="Postgres EU" />,
                true
            );

            const cluster = fake.resources.find(resource => resource.type === aws.rds.Cluster)!;
            expect(cluster.opts.protect).toBe(true);
            expect(cluster.config).toMatchObject({
                deletionProtection: true,
                backupRetentionPeriod: 35,
                deleteAutomatedBackups: false,
                skipFinalSnapshot: false
            });
            expect(await resolve(cluster.config.finalSnapshotIdentifier)).toMatch(
                /^webiny-storage-pg-eu-pg-final-/
            );

            const secret = fake.resources.find(
                resource => resource.type === aws.secretsmanager.Secret
            )!;
            expect(secret.opts.protect).toBe(true);
            expect(secret.config.recoveryWindowInDays).toBe(7);
            expect(secret.config.description).toBe(
                `Credentials of the Webiny tenant storage "pg-eu".`
            );
        });
    });
});
