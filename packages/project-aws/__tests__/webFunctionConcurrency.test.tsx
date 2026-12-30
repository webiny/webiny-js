import React from "react";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import * as aws from "@pulumi/aws";
import * as pulumi from "@pulumi/pulumi";
import type { PulumiAppModuleDefinition } from "@webiny/pulumi";
import { AuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { AuroraPostgresCluster } from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/ExternalPostgres.js";
import { ApiGraphql } from "~/pulumi/apps/api/ApiGraphql.js";
import {
    ApiGraphqlWeb,
    WEB_FUNCTION_DEFAULT_CONCURRENCY
} from "~/pulumi/apps/api/ApiGraphqlWeb.js";
import { PostgresDatabaseConfig } from "~/pulumi/apps/extensions/PostgresDatabaseConfig.js";
import { CoreOutput } from "~/pulumi/apps/common/CoreOutput.js";
import { VpcConfig } from "~/pulumi/apps/common/VpcConfig.js";
import { sealEnvVariables } from "~/pulumi/utils/lambdaEnvVariables.js";
import { renderAwsConfig, toProjectConfig, useHostingType } from "./renderAwsConfig.js";

/**
 * How many requests one web function environment serves at once. With an external Postgres (behind
 * a connection pooler with a client limit, like Supabase's), no more than the environment's pool has
 * connections, so no request waits for one. Otherwise the web function's default, 16, as before.
 */

interface RecordedResource {
    type: unknown;
    name: string;
    config: Record<string, any>;
}

/* The web function's revision, as `createApiPulumiApp` adds it with the given concurrency. */
const addWebFunction = (maxConcurrencyPerEnvironment: number | undefined) => {
    const resources: RecordedResource[] = [];
    const modules = new Map<unknown, unknown>();
    modules.set(
        CoreOutput,
        pulumi.output({ eventBusName: "bus", eventBusArn: "bus-arn", fileManagerBucketId: "fm" })
    );
    modules.set(VpcConfig, {
        functionVpcConfig: pulumi.output({ subnetIds: [], securityGroupIds: [] }),
        enabled: pulumi.output(false)
    });

    const app = {
        env: { name: "dev", isProduction: false },
        paths: { workspace: "/project/.webiny/workspaces/apps/api" },
        addResource(type: unknown, resource: { name: string; config: Record<string, any> }) {
            const recorded = { type, name: resource.name, config: resource.config };
            resources.push(recorded);
            return {
                ...recorded,
                output: new Proxy({} as Record<string, unknown>, {
                    get: (_, prop) =>
                        typeof prop === "string"
                            ? pulumi.output(
                                  prop in resource.config
                                      ? resource.config[prop]
                                      : `${resource.name}.${prop}`
                              )
                            : undefined
                })
            };
        },
        addHandler() {
            return pulumi.output("handler");
        },
        addModule(def: PulumiAppModuleDefinition<unknown, unknown>, config?: unknown) {
            const created = def.run(app as never, config);
            modules.set(def, created);
            return created;
        },
        getModule(def: unknown) {
            return modules.get(def);
        }
    };

    app.addModule(ApiGraphql as never, { env: {} });
    app.addModule(ApiGraphqlWeb as never, {
        namePrefix: "",
        vpc: null,
        env: {},
        maxConcurrencyPerEnvironment
    });

    const revision = resources.find(
        resource =>
            resource.type === aws.lambdaweb.FunctionRevision &&
            resource.name === "graphql-web-revision"
    );
    expect(revision, "the web function's revision is created").toBeDefined();
    return revision!.config.serviceConfig.maxConcurrencyPerEnvironment as number;
};

/* The concurrency `createApiPulumiApp` gives the web function for a rendered config. */
const concurrencyFor = async (element: React.ReactElement | null) => {
    const config = element ? await renderAwsConfig(element) : {};
    const postgres = PostgresDatabaseConfig.fromExtension(toProjectConfig(config));
    return addWebFunction(PostgresDatabaseConfig.webFunctionConcurrency(postgres));
};

describe("the web function's concurrency per environment", () => {
    let restoreHostingType: () => void;

    beforeAll(() => {
        sealEnvVariables();
        process.env.AWS_REGION = process.env.AWS_REGION || "eu-central-1";
        restoreHostingType = useHostingType("aws");
    });

    afterAll(() => {
        restoreHostingType();
    });

    it("is 16 when nothing sets it", () => {
        expect(WEB_FUNCTION_DEFAULT_CONCURRENCY).toBe(16);
        expect(addWebFunction(undefined)).toBe(16);
    });

    it("stays 16 on DynamoDB", async () => {
        await expect(concurrencyFor(null)).resolves.toBe(16);
    });

    it("stays 16 with <Infra.Core.AuroraPostgres />, whatever its pool size", async () => {
        await expect(concurrencyFor(<AuroraPostgres />)).resolves.toBe(16);
        await expect(concurrencyFor(<AuroraPostgresCluster poolSize={20} />)).resolves.toBe(16);
    });

    it("is the pool size with an external Postgres", async () => {
        await expect(
            concurrencyFor(<ExternalPostgres storageFamily="Acme Postgres" poolSize={6} />)
        ).resolves.toBe(6);
        await expect(
            concurrencyFor(<ExternalPostgres storageFamily="Acme Postgres" poolSize={12} />)
        ).resolves.toBe(12);
    });
});
