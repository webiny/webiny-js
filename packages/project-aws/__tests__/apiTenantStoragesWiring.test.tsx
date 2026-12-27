import React from "react";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as pulumi from "@pulumi/pulumi";
import { Container } from "@webiny/di";
import { ApiPulumi } from "@webiny/project-extensions-aws/abstractions/features/pulumi/index.js";
import { DynamoDb } from "@webiny/project-extensions-aws/extensions/index.js";
import { ExternalTenantStorage } from "@webiny/project-extensions-aws/extensions/index.js";
import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import type { ApiPulumiApp } from "~/pulumi/apps/api/createApiPulumiApp.js";
import { addTenantStorageEntries } from "~/pulumi/apps/api/ApiTenantStorages.js";
import { addSchemaSetupSecrets } from "~/pulumi/apps/api/ApiSchemaSetupRole.js";
import { renderAwsConfig, toProjectConfig, useHostingType } from "./renderAwsConfig.js";

const sdk = vi.hoisted(() => ({ current: undefined as unknown }));

vi.mock("~/pulumi/getAwsProjectSdk.js", () => ({ getAwsProjectSdk: async () => sdk.current }));
vi.mock("@webiny/project", async importOriginal => ({
    ...(await importOriginal<object>()),
    getProjectSdk: async () => sdk.current
}));

interface CreatedResource {
    type: string;
    name: string;
    inputs: Record<string, any>;
}

const EXTERNAL_IDS = ["ps-1", "ps-2", "ps-3", "ps-4", "ps-5"];

const CORE_OUTPUT = {
    fileManagerBucketId: "fm-bucket",
    primaryDynamodbTableArn: "arn:table",
    primaryDynamodbTableName: "table",
    primaryDynamodbTableHashKey: "PK",
    primaryDynamodbTableRangeKey: "SK",
    auditLogsDynamodbTableArn: "arn:logs",
    auditLogsDynamodbTableName: "logs",
    cognitoUserPoolId: "pool",
    cognitoUserPoolArn: "arn:pool",
    cognitoAppClientId: "client",
    eventBusName: "bus",
    eventBusArn: "arn:bus",
    storages: [
        {
            id: "pg-eu",
            label: "Postgres EU",
            retired: false,
            pgWriterHost: "pg-eu.writer",
            pgPort: 5432,
            pgDatabase: "webiny",
            pgUser: "webiny",
            pgSecretArn: "arn:pg-eu-cluster-secret"
        },
        ...EXTERNAL_IDS.map(id => ({ id, label: id, retired: false, external: true }))
    ]
};

// A provider with five storages, as PlanetScale's and Supabase's extensions add theirs.
class ProviderApiPulumi implements ApiPulumi.Interface {
    async execute(app: ApiPulumi.Params) {
        const api = app as ApiPulumiApp;
        const entries = EXTERNAL_IDS.map(id => ({
            id,
            label: id,
            retired: false,
            type: "postgres" as const,
            connection: { WEBINY_PG_SECRET_ARN: pulumi.output(`arn:${id}-app`) }
        }));
        addTenantStorageEntries(api, entries);
        addSchemaSetupSecrets(api, {
            name: "acme",
            secretArns: EXTERNAL_IDS.map(id => `arn:${id}-migrator`)
        });
    }
}

// Runs the real api app's program, with Pulumi creating nothing.
const deployApi = async (config: React.ReactNode, handlers: "provider" | "none") => {
    const projectConfig = toProjectConfig(await renderAwsConfig(config));
    const container = new Container();
    if (handlers === "provider") {
        container.register(
            ApiPulumi.createImplementation({ implementation: ProviderApiPulumi, dependencies: [] })
        );
    }
    sdk.current = {
        getProjectConfig: async () => projectConfig,
        getPulumiResourceNamePrefix: async () => "wby-",
        getFeatureFlags: async () => ({ isEnabled: () => false }),
        getProductionEnvironments: async () => ["prod"],
        getContainer: () => container,
        getAppStackOutput: async () => CORE_OUTPUT
    };

    const created: CreatedResource[] = [];
    await pulumi.runtime.setMocks(
        {
            newResource: ({ type, name, inputs }) => {
                created.push({ type, name, inputs });
                const state = {
                    ...inputs,
                    arn: `arn:${name}`,
                    versionId: `${name}-version`,
                    functionUrl: `https://${name}.lambda-url.aws/`
                };
                return { id: `${name}-id`, state };
            },
            call: ({ inputs }) => ({ ...inputs, accountId: "123456789012" })
        },
        "webiny",
        "dev"
    );

    const { createApiPulumiApp } = await import("~/pulumi/apps/api/createApiPulumiApp.js");
    await pulumi.runtime.runInPulumiStack(async () => {
        return createApiPulumiApp().run({ env: "dev", variant: "" } as never);
    });

    const ofType = (type: string) => created.filter(resource => resource.type === type);
    const envs: Record<string, Record<string, string>> = {};
    for (const fn of ofType("aws:lambda/function:Function")) {
        envs[fn.name] = fn.inputs.environment?.variables ?? {};
    }
    for (const revision of ofType("aws:lambdaweb/functionRevision:FunctionRevision")) {
        envs[revision.name] = revision.inputs.serviceConfig.environmentVariables;
    }
    const policy = (name: string) => {
        const resource = ofType("aws:iam/rolePolicy:RolePolicy").find(item => item.name === name);
        return JSON.parse(resource!.inputs.policy).Statement[0].Resource as string[];
    };
    return { envs, policy, ofType };
};

const CONNECTING_FUNCTIONS = [
    "wby-background-task",
    "wby-fm-download",
    "wby-graphql",
    "wby-graphql-stream",
    "wby-graphql-web-revision",
    "wby-schema-setup"
];

describe("the whole api app with tenant storages", () => {
    let restoreHostingType: () => void;

    beforeAll(() => {
        restoreHostingType = useHostingType("aws");
        vi.stubEnv("AWS_REGION", "eu-central-1");
        vi.stubEnv("WEBINY_PROJECT_NAME", "wiring-test");
        vi.stubEnv("WEBINY_ENV", "dev");
    });

    afterAll(() => {
        restoreHostingType();
        vi.unstubAllEnvs();
    });

    it("deploys 5 external storages and an Aurora one, with only their secret in the functions' env", async () => {
        const { envs, policy, ofType } = await deployApi(
            <>
                <TenantStorageAuroraPostgres id="pg-eu" label="Postgres EU" />
                {EXTERNAL_IDS.map(id => (
                    <ExternalTenantStorage
                        key={id}
                        id={id}
                        label={id}
                        family="Acme Postgres"
                        component="<Infra.Core.TenantStorage.Acme>"
                    />
                ))}
            </>,
            "provider"
        );

        const [version] = ofType("aws:secretsmanager/secretVersion:SecretVersion");
        const secretString = version.inputs.secretString.value ?? version.inputs.secretString;
        const entries: Array<{ id: string }> = JSON.parse(secretString);
        expect(entries.map(entry => entry.id)).toEqual(["pg-eu", ...EXTERNAL_IDS]);

        for (const name of CONNECTING_FUNCTIONS) {
            expect(envs[name], name).toMatchObject({
                WEBINY_TENANT_STORAGES_SECRET_ARN: "arn:wby-tenant-storages",
                WEBINY_TENANT_STORAGES_SECRET_VERSION: "wby-tenant-storages-version"
            });
            expect(envs[name], name).not.toHaveProperty("WEBINY_TENANT_STORAGES");
        }
        expect(envs["wby-graphql"].NODE_EXTRA_CA_CERTS).toBe("/var/runtime/ca-cert.pem");
        expect(envs["wby-graphql-web-revision"].NODE_EXTRA_CA_CERTS).toBe(
            "/var/task/rds-ca-bundle.pem"
        );

        const apiSecrets = ["arn:pg-eu-cluster-secret", "arn:wby-tenant-storages"];
        expect(policy("wby-api-lambda-pg-secret")).toEqual(apiSecrets);
        expect(policy("wby-acme-schema-setup-cluster-secrets")).toEqual(apiSecrets);
    });

    it("creates no secret and sets no env without tenant storages", async () => {
        const { envs, ofType } = await deployApi(<DynamoDb />, "none");

        expect(ofType("aws:secretsmanager/secret:Secret")).toEqual([]);
        expect(Object.keys(envs)).toContain("wby-graphql");
        for (const [name, env] of Object.entries(envs)) {
            const names = Object.keys(env).filter(key => key.startsWith("WEBINY_TENANT_STORAGES"));
            expect(names, name).toEqual([]);
        }
    });
});
