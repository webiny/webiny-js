import React from "react";
import { afterAll } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import * as pulumi from "@pulumi/pulumi";
import { Container } from "@webiny/di";
import type { GetProductionEnvironments } from "@webiny/project/abstractions/index.js";
import type { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import type { UiService } from "@webiny/project/abstractions/index.js";
import { BlueGreenDeployments } from "@webiny/project-extensions-aws/extensions/BlueGreenDeployments.js";
import { DynamoDb } from "@webiny/project-extensions-aws/extensions/index.js";
import { ExternalTenantStorage } from "@webiny/project-extensions-aws/extensions/index.js";
import { OpenSearch } from "@webiny/project-extensions-aws/extensions/index.js";
import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { Vpc } from "@webiny/project-extensions-aws/extensions/index.js";
import { SetDatabaseSetupOutput } from "~/extensions/ProjectAws/SetDatabaseSetupOutput.js";
import { AddTenantStorages } from "~/extensions/ProjectAws/TenantStorages/AddTenantStorages.js";
import { ValidateTenantStoragesBeforeCoreDeployImpl } from "~/extensions/ProjectAws/TenantStorages/ValidateTenantStoragesBeforeCoreDeploy.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";
import { PostgresDatabaseConfig } from "~/pulumi/apps/extensions/PostgresDatabaseConfig.js";
import { renderAwsConfig } from "./renderAwsConfig.js";
import { toProjectConfig } from "./renderAwsConfig.js";
import { useHostingType } from "./renderAwsConfig.js";
import { runPulumiProgram } from "./runPulumiProgram.js";

/**
 * A project with tenant storages only: the one marked with `default` is its default storage, and
 * the deploy creates no DynamoDB table for it.
 */

const sdk = vi.hoisted(() => ({ current: undefined as unknown }));

vi.mock("~/pulumi/getAwsProjectSdk.js", () => ({ getAwsProjectSdk: async () => sdk.current }));
vi.mock("@webiny/project", async importOriginal => ({
    ...(await importOriginal<object>()),
    getProjectSdk: async () => sdk.current
}));

const resolve = <T,>(value: pulumi.Input<T>): Promise<T> => {
    return new Promise(done => pulumi.output(value).apply(done as (value: unknown) => void));
};

const AURORA_ONLY = (
    <>
        <Vpc enabled useVpcEndpoints />
        <TenantStorageAuroraPostgres id="main" label="Main" default />
        <TenantStorageAuroraPostgres id="eu" label="Europe" />
    </>
);

const Acme = (props: { id: string; default?: boolean; poolSize?: number }) => (
    <ExternalTenantStorage
        label={props.id}
        family="Acme Postgres"
        component="<Infra.Core.TenantStorage.Acme>"
        {...props}
    />
);

const useProject = async (
    config: React.ReactNode,
    coreOutput: Record<string, unknown> | null,
    register: (container: Container) => void = () => undefined
) => {
    const projectConfig = toProjectConfig(await renderAwsConfig(config));
    const container = new Container();
    container.registerInstance(
        (await import("@webiny/project/abstractions/index.js")).GetProjectConfigService,
        { execute: async () => projectConfig } as GetProjectConfigService.Interface
    );
    register(container);
    sdk.current = {
        getProjectConfig: async () => projectConfig,
        getPulumiResourceNamePrefix: async () => "wby-",
        getFeatureFlags: async () => ({ isEnabled: () => false }),
        getProductionEnvironments: async () => ["prod"],
        getContainer: () => container,
        getAppStackOutput: async () => coreOutput
    };
};

const deployCore = async (config: React.ReactNode) => {
    await useProject(config, null, container => {
        container.register(SetDatabaseSetupOutput);
        container.register(AddTenantStorages);
    });
    const { createCorePulumiApp } = await import("~/pulumi/apps/core/createCorePulumiApp.js");
    const { created, ofType, outputs } = await runPulumiProgram(createCorePulumiApp);
    const types = new Set(created.map(resource => resource.type));
    const endpoints = ofType("aws:ec2/vpcEndpoint:VpcEndpoint").map(({ name }) => name);
    const resolved: Record<string, any> = await resolve(outputs as pulumi.Input<object>);
    return { types, endpoints, ofType, outputs: resolved };
};

const deployApi = async (config: React.ReactNode, coreOutput: Record<string, unknown>) => {
    await useProject(config, coreOutput);
    const { createApiPulumiApp } = await import("~/pulumi/apps/api/createApiPulumiApp.js");
    const { created, ofType } = await runPulumiProgram(createApiPulumiApp);

    const [version] = ofType("aws:secretsmanager/secretVersion:SecretVersion");
    const secretString = version.inputs.secretString.value ?? version.inputs.secretString;
    const [invocation] = ofType("aws:lambda/invocation:Invocation");
    const [revision] = ofType("aws:lambdaweb/functionRevision:FunctionRevision");
    const graphql = ofType("aws:lambda/function:Function").find(
        ({ name }) => name === "wby-graphql"
    );
    return {
        types: new Set(created.map(resource => resource.type)),
        entries: JSON.parse(secretString),
        setupEvent: JSON.parse(invocation.inputs.input),
        web: revision.inputs.serviceConfig,
        graphqlEnv: graphql!.inputs.environment.variables as Record<string, string>
    };
};

const validate = async (config: React.ReactNode) => {
    const projectConfig = toProjectConfig(await renderAwsConfig(config));
    const lines: string[] = [];
    await new ValidateTenantStoragesBeforeCoreDeployImpl(
        { execute: async () => projectConfig } as unknown as GetProjectConfigService.Interface,
        { get: () => ({ env: "dev" }) } as unknown as ProjectSdkParamsService.Interface,
        { execute: async () => ["prod"] } as unknown as GetProductionEnvironments.Interface,
        { info: (line: string) => lines.push(line) } as unknown as UiService.Interface
    ).execute();
    return lines;
};

const refusal = async (config: React.ReactNode) => {
    try {
        await validate(config);
    } catch (error) {
        const { message, cause } = error as Error & { cause?: Error };
        return { reason: cause?.message, message };
    }
    throw new Error("Expected the check to refuse, and it passed.");
};

describe("a tenant storage marked with `default` on AWS", () => {
    let restoreHostingType: () => void;

    beforeAll(() => {
        restoreHostingType = useHostingType("aws");
        vi.stubEnv("AWS_REGION", "eu-central-1");
        vi.stubEnv("WEBINY_PROJECT_NAME", "default-storage-test");
        vi.stubEnv("WEBINY_ENV", "dev");
        pulumi.runtime.setConfig("aws:region", "eu-central-1");
    });

    afterAll(() => {
        restoreHostingType();
        vi.unstubAllEnvs();
    });

    describe("the core app", () => {
        it("creates no DynamoDB table, no DynamoDB endpoint and no OpenSearch domain", async () => {
            const core = await deployCore(AURORA_ONLY);

            expect([...core.types].filter(type => /dynamodb|opensearch/i.test(type))).toEqual([]);
            expect(core.endpoints).toContain("wby-vpc-s3-vpc-endpoint");
            expect(core.endpoints).not.toContain("wby-vpc-dynamodb-vpc-endpoint");
            expect(core.ofType("aws:rds/cluster:Cluster").map(({ name }) => name)).toEqual([
                "wby-storage-main-pg-db",
                "wby-storage-eu-pg-db"
            ]);
        });

        it("records which storage is the default, and hands its manifests to the api's schema setup", async () => {
            const { outputs } = await deployCore(AURORA_ONLY);

            expect(outputs).toMatchObject({
                databaseSetup: "pg",
                defaultStorageFamily: "Aurora Postgres",
                defaultStorageComponent: "<Infra.Core.TenantStorage.AuroraPostgres>"
            });
            const [main, eu] = outputs.storages;
            expect(main).toMatchObject({ id: "main", default: true });
            expect(eu).toMatchObject({ id: "eu" });
            expect(eu).not.toHaveProperty("default");
            expect(outputs.serviceManifests).toEqual([
                { name: "core", manifest: { eventBus: expect.any(Object) } }
            ]);
            expect(DefaultStorage.fromDeployedOutput(outputs)?.tenantStorage).toMatchObject({
                id: "main",
                isDefault: true
            });
        });

        it("still creates the tables next to a DynamoDB main storage", async () => {
            const core = await deployCore(
                <>
                    <DynamoDb />
                    <Vpc enabled />
                    <TenantStorageAuroraPostgres id="eu" label="Europe" />
                </>
            );

            expect(core.ofType("aws:dynamodb/table:Table")).toHaveLength(2);
            expect(core.endpoints).toContain("wby-vpc-dynamodb-vpc-endpoint");
            expect(core.outputs.storages[0]).not.toHaveProperty("default");
        });
    });

    describe("the api app", () => {
        const CORE_OUTPUT = {
            databaseSetup: "pg",
            fileManagerBucketId: "fm-bucket",
            cognitoUserPoolId: "pool",
            cognitoUserPoolArn: "arn:pool",
            cognitoAppClientId: "client",
            eventBusName: "bus",
            eventBusArn: "arn:bus",
            serviceManifests: [{ name: "core", manifest: { eventBus: { name: "bus" } } }],
            storages: ["main", "eu"].map(id => ({
                id,
                label: id,
                retired: false,
                pgWriterHost: `${id}.writer`,
                pgPort: 5432,
                pgDatabase: "webiny",
                pgUser: "webiny",
                pgSecretArn: `arn:${id}-cluster-secret`
            }))
        };
        const [main, eu] = CORE_OUTPUT.storages;
        const DEPLOYED = { ...CORE_OUTPUT, storages: [{ ...main, default: true }, eu] };

        it("marks the default storage in the secret the API reads, and no other", async () => {
            const api = await deployApi(AURORA_ONLY, DEPLOYED);

            expect(api.entries).toEqual([
                expect.objectContaining({ id: "main", default: true }),
                expect.not.objectContaining({ default: expect.anything() })
            ]);
            expect(api.entries[0].connection.WEBINY_PG_HOST).toBe("main.writer");
        });

        it("stores every manifest through the schema setup, and writes nothing to DynamoDB", async () => {
            const api = await deployApi(AURORA_ONLY, DEPLOYED);

            const { serviceManifests } = api.setupEvent.WebinySqlSchemaSetup;
            const names = serviceManifests.map(({ name }: { name: string }) => name);
            expect(names).toEqual(expect.arrayContaining(["core", "api", "scheduler"]));
            expect([...api.types].filter(type => type.includes("dynamodb"))).toEqual([]);
        });

        it("gives the functions no main storage's connection and no DynamoDB table", async () => {
            const { graphqlEnv } = await deployApi(AURORA_ONLY, DEPLOYED);

            expect(graphqlEnv).not.toHaveProperty("WEBINY_PG_HOST");
            expect(graphqlEnv.DB_TABLE).toBeUndefined();
            expect(graphqlEnv.WEBINY_TENANT_STORAGES_SECRET_ARN).toBe("arn:wby-tenant-storages");
        });

        it("keeps Aurora's pool and concurrency in the web function", async () => {
            const { web } = await deployApi(AURORA_ONLY, DEPLOYED);

            expect(web.environmentVariables.WEBINY_PG_POOL_MAX).toBe("16");
            expect(web.maxConcurrencyPerEnvironment).toBe(16);
        });

        it("sizes the web function for the pool of an external default storage", async () => {
            const storages = [{ id: "acme", label: "acme", retired: false, external: true }];
            const config = <Acme id="acme" default poolSize={8} />;
            const { web } = await deployApi(config, { ...CORE_OUTPUT, storages });

            expect(web.environmentVariables.WEBINY_PG_POOL_MAX).toBe("8");
            expect(web.maxConcurrencyPerEnvironment).toBe(8);
        });

        it("ignores an external storage's pool size next to a main storage", async () => {
            const config = toProjectConfig(
                await renderAwsConfig(
                    <>
                        <DynamoDb />
                        <Acme id="acme" poolSize={8} />
                    </>
                )
            );

            expect(PostgresDatabaseConfig.forWebFunction(config)).toBeUndefined();
        });
    });

    describe("the checks before deploy core", () => {
        it("print it first in the storages line, as the default storage with root on it", async () => {
            expect(await validate(AURORA_ONLY)).toEqual([
                'Storages: main = Aurora Postgres "Main" (default, root); eu = Aurora Postgres "Europe"'
            ]);
        });

        it("need a VPC for its cluster", async () => {
            const result = await refusal(
                <TenantStorageAuroraPostgres id="main" label="Main" default />
            );
            expect(result.reason).toBe("Cannot deploy Postgres without a VPC.");
        });

        it("refuse OpenSearch, which needs DynamoDB", async () => {
            const result = await refusal(
                <>
                    <Acme id="acme" default />
                    <OpenSearch enabled />
                </>
            );
            expect(result.reason).toBe("Cannot deploy Postgres with OpenSearch enabled.");
            expect(result.message).toContain(
                'Remove <Infra.Core.OpenSearch enabled />, or remove `default` from tenant storage "acme"'
            );
        });

        it("refuse blue-green deployments, which need DynamoDB", async () => {
            const result = await refusal(
                <>
                    <Acme id="acme" default />
                    <BlueGreenDeployments
                        enabled
                        domains={{
                            acmCertificateArn:
                                "arn:aws:acm:us-east-1:000000000000:certificate/example",
                            sslSupportMethod: "sni-only",
                            domains: { api: ["api.example.com"], admin: ["admin.example.com"] }
                        }}
                        deployments={[
                            { name: "green", env: "dev", variant: "green" },
                            { name: "blue", env: "dev", variant: "blue" }
                        ]}
                    />
                </>
            );
            expect(result.reason).toBe("Cannot deploy Postgres with blue-green deployments.");
            expect(result.message).toContain('`default` from tenant storage "acme"');
        });
    });
});
