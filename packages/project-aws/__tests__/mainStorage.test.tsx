import React from "react";
import path from "path";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { GetProductionEnvironments } from "@webiny/project/abstractions/index.js";
import { GetProjectConfigService } from "@webiny/project/abstractions/index.js";
import { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import { UiService } from "@webiny/project/abstractions/index.js";
import type { AfterDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { ApiBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreBeforeDeploy } from "@webiny/project-extensions-aws/abstractions/index.js";
import { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import type { DeployApp } from "@webiny/project-extensions-aws/abstractions/index.js";
import { AuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { DynamoDb } from "@webiny/project-extensions-aws/extensions/index.js";
import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { ExternalTenantStorage } from "@webiny/project-extensions-aws/extensions/index.js";
import { OpenSearch } from "@webiny/project-extensions-aws/extensions/index.js";
import { GetAppStackOutput } from "~/abstractions/features/GetAppStackOutput.js";
import { IsRemotePulumiBackendService } from "~/abstractions/services/IsRemotePulumiBackendService.js";
import { DeployAppWithHooks } from "~/decorators/DeployAppWithHooks.js";
import { ProjectAws } from "~/extensions/ProjectAws.js";
import { apiBeforeDeploy } from "~/features/hooks/ApiBeforeDeploy/ApiBeforeDeploy.js";
import { coreBeforeDeploy } from "~/features/hooks/CoreBeforeDeploy/CoreBeforeDeploy.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";
import { renderAwsConfig } from "./renderAwsConfig.js";
import { toProjectConfig } from "./renderAwsConfig.js";

const Supabase = () => (
    <ExternalPostgres
        storageFamily="Supabase Postgres"
        component="<Infra.Core.Supabase />"
        poolSize={8}
    />
);

const TenantStorage = () => (
    <ExternalTenantStorage
        id="acme-eu"
        label="Acme EU"
        family="Acme Postgres"
        component="<Infra.TenantStorage.Acme>"
    />
);

const DEPLOYED_DYNAMO_DB = {
    databaseSetup: "ddb",
    defaultStorageFamily: "DynamoDB",
    defaultStorageComponent: undefined
};

const DEPLOYED_DYNAMO_DB_OPENSEARCH = {
    databaseSetup: "ddb+os",
    defaultStorageFamily: "DynamoDB + OpenSearch",
    defaultStorageComponent: undefined
};

const DEPLOYED_SUPABASE = {
    databaseSetup: "pg",
    defaultStorageFamily: "Supabase Postgres",
    defaultStorageComponent: "<Infra.Core.Supabase />"
};

describe("the main storage of an AWS project", () => {
    beforeEach(() => {
        vi.stubEnv("WEBINY_HOSTING_TYPE", "aws");
    });

    afterEach(() => {
        vi.unstubAllEnvs();
    });

    /* What `getProjectConfig` renders in a project: `ProjectAws`, then the project's own config. */
    const renderProject = (children: React.ReactNode) =>
        renderAwsConfig(
            <>
                <ProjectAws />
                {children}
            </>
        );

    const outputsOf = async (children: React.ReactNode) => {
        const config = toProjectConfig(await renderProject(children));
        return DefaultStorage.fromProjectConfig(config).toOutputs();
    };

    /*
     * Runs `deploy core` or `deploy api` with every hook the config renders for it, in its order.
     * Only Pulumi and what the hooks read from outside the config are stand-ins: `deployed` is the
     * core stack's output.
     */
    const deployApp = async (
        app: "core" | "api",
        children: React.ReactNode,
        deployed: Record<string, unknown> | null
    ) => {
        const rendered = await renderProject(children);
        const projectConfig = toProjectConfig(rendered);
        const container = new Container();
        const register = (abstraction: unknown, instance: unknown) => {
            container.registerInstance(abstraction as typeof UiService, instance as never);
        };
        register(GetProjectConfigService, { execute: async () => projectConfig });
        register(CoreStackOutputService, { execute: async () => deployed });
        register(GetAppStackOutput, { execute: async () => deployed });
        register(GetProductionEnvironments, { execute: async () => ["prod"] });
        register(ProjectSdkParamsService, { get: () => ({ env: "dev" }) });
        register(IsRemotePulumiBackendService, { execute: () => false });
        register(UiService, { info: () => undefined, warning: () => undefined });

        container.registerComposite(coreBeforeDeploy);
        container.registerComposite(apiBeforeDeploy);
        const hooks = rendered[app === "core" ? "Core/BeforeDeploy" : "Api/BeforeDeploy"];
        for (const { src } of hooks as Array<{ src: string }>) {
            // It asks AWS for a role.
            if (src.endsWith("/EnsureOsServiceRoleBeforeCoreDeploy.js")) {
                continue;
            }
            const module = await import(/* @vite-ignore */ src.replace(/\.js$/, ".ts"));
            container.register(module[path.basename(src, ".js")]);
        }

        const nothing = { execute: async () => undefined } as AfterDeploy.Interface;
        const pulumi = vi.fn();
        const deploy = new DeployAppWithHooks(
            nothing,
            nothing,
            nothing,
            nothing,
            app === "api" ? container.resolve(ApiBeforeDeploy) : nothing,
            nothing,
            app === "core" ? container.resolve(CoreBeforeDeploy) : nothing,
            nothing,
            { execute: pulumi } as unknown as DeployApp.Interface
        );

        try {
            await deploy.execute({ app, env: "dev" } as DeployApp.Params);
        } catch (error) {
            const { message, cause } = error as Error & { cause?: Error };
            return { reason: cause?.message, message, ranPulumi: pulumi.mock.calls.length > 0 };
        }
        return { ranPulumi: pulumi.mock.calls.length > 0 };
    };

    const deployCore = (
        children: React.ReactNode,
        deployed: Record<string, unknown> | null = null
    ) => deployApp("core", children, deployed);

    it("isn't implied: ProjectAws declares none", async () => {
        const rendered = await renderProject(null);

        expect(rendered).not.toHaveProperty("Project/DatabaseSetup");
        expect(DefaultStorage.findInProjectConfig(toProjectConfig(rendered))).toBeUndefined();
    });

    it("records the same outputs for DynamoDB as when it was implied", async () => {
        expect(await outputsOf(<DynamoDb />)).toEqual(DEPLOYED_DYNAMO_DB);
        expect(
            await outputsOf(
                <>
                    <OpenSearch enabled={false} />
                    <DynamoDb />
                </>
            )
        ).toEqual(DEPLOYED_DYNAMO_DB);
    });

    it.each([
        [
            "after",
            <>
                <DynamoDb />
                <OpenSearch enabled />
            </>
        ],
        [
            "before",
            <>
                <OpenSearch enabled />
                <DynamoDb />
            </>
        ]
    ])("is DynamoDB + OpenSearch with OpenSearch enabled %s it", async (_, config) => {
        expect(await outputsOf(config)).toEqual({
            databaseSetup: "ddb+os",
            defaultStorageFamily: "DynamoDB + OpenSearch",
            defaultStorageComponent: undefined
        });
    });

    describe("deploy core", () => {
        it.each([
            ["no storage", null],
            ["only OpenSearch", <OpenSearch enabled key="os" />],
            ["only DynamoDB's point-in-time recovery", <DynamoDb.Pitr enabled key="pitr" />],
            ["only a tenant storage", <TenantStorage key="tenant" />]
        ])("is refused on a first deploy with %s, naming the line to add", async (_, config) => {
            const result = await deployCore(config);

            expect(result.reason).toBe("Your project config declares no main storage.");
            expect(result.message).toContain(
                "Add <Infra.Core.DynamoDb /> to your webiny.config.tsx"
            );
            expect(result.ranPulumi).toBe(false);
        });

        it("is refused when a deployed DynamoDB project has no line for it", async () => {
            const result = await deployCore(null, DEPLOYED_DYNAMO_DB);

            expect(result.message).toContain(
                "Add <Infra.Core.DynamoDb /> to your webiny.config.tsx"
            );
            expect(result.ranPulumi).toBe(false);
        });

        it("asks a deployed Postgres project for its own line back, not for DynamoDB", async () => {
            const result = await deployCore(null, DEPLOYED_SUPABASE);

            expect(result.message).toContain("(add <Infra.Core.Supabase />)");
            expect(result.message).not.toContain("<Infra.Core.DynamoDb />");
            expect(result.ranPulumi).toBe(false);
        });

        it.each([
            ["<Infra.Core.AuroraPostgres />", <AuroraPostgres key="aurora" />],
            ["<Infra.Core.Supabase />", <Supabase key="supabase" />],
            [
                "Acme Postgres",
                <ExternalPostgres key="acme" storageFamily="Acme Postgres" poolSize={8} />
            ]
        ])(
            "is refused with <Infra.Core.DynamoDb /> next to %s, in either order",
            async (name, line) => {
                const after = await deployCore(
                    <>
                        <DynamoDb />
                        {line}
                    </>
                );
                const before = await deployCore(
                    <>
                        {line}
                        <DynamoDb />
                    </>
                );

                expect(after.message).toContain(`<Infra.Core.DynamoDb /> and ${name}`);
                expect(after.ranPulumi).toBe(false);
                expect(before).toEqual(after);
            }
        );

        it("runs Pulumi with <Infra.Core.DynamoDb />, on a first deploy and a redeploy, also next to a tenant storage", async () => {
            const config = (
                <>
                    <DynamoDb />
                    <TenantStorage />
                </>
            );

            expect(await deployCore(<DynamoDb />)).toEqual({ ranPulumi: true });
            expect(await deployCore(<DynamoDb />, DEPLOYED_DYNAMO_DB)).toEqual({ ranPulumi: true });
            expect(await deployCore(config)).toEqual({ ranPulumi: true });
        });

        it("runs Pulumi with a Postgres main storage alone", async () => {
            expect(await deployCore(<Supabase />)).toEqual({ ranPulumi: true });
        });

        it("asks a deployed DynamoDB + OpenSearch project that lost both lines for both", async () => {
            const result = await deployCore(null, DEPLOYED_DYNAMO_DB_OPENSEARCH);

            expect(result.message).toContain(
                "Add <Infra.Core.DynamoDb /> and <Infra.Core.OpenSearch enabled /> to your webiny.config.tsx"
            );
            expect(result.ranPulumi).toBe(false);
        });

        it("asks it for the DynamoDB line alone when it still has the OpenSearch one", async () => {
            const result = await deployCore(<OpenSearch enabled />, DEPLOYED_DYNAMO_DB_OPENSEARCH);

            expect(result.message).toContain(
                "Add <Infra.Core.DynamoDb /> to your webiny.config.tsx"
            );
            expect(result.ranPulumi).toBe(false);
        });

        it("asks it for both lines when it swapped them for Postgres", async () => {
            const result = await deployCore(<Supabase />, DEPLOYED_DYNAMO_DB_OPENSEARCH);

            expect(result.message).toContain(
                "(remove <Infra.Core.Supabase /> and add <Infra.Core.DynamoDb /> and <Infra.Core.OpenSearch enabled />)"
            );
            expect(result.ranPulumi).toBe(false);
        });
    });

    /* DynamoDB and DynamoDB + OpenSearch are two presets, chosen at the first deploy. */
    describe.each(["core", "api"] as const)("deploy %s on a deployed DynamoDB preset", app => {
        const dynamoDb = <DynamoDb />;
        const withOpenSearch = (
            <>
                <DynamoDb />
                <OpenSearch enabled />
            </>
        );
        const withOpenSearchFirst = (
            <>
                <OpenSearch enabled />
                <DynamoDb />
            </>
        );
        const withOpenSearchDisabled = (
            <>
                <DynamoDb />
                <OpenSearch enabled={false} />
            </>
        );

        it.each([
            ["is removed", dynamoDb],
            ["is disabled", withOpenSearchDisabled]
        ])("is refused when OpenSearch %s, naming the line to put back", async (_, config) => {
            const result = await deployApp(app, config, DEPLOYED_DYNAMO_DB_OPENSEARCH);

            expect(result.reason).toBe(
                "Cannot deploy without OpenSearch. The Core application was deployed with DynamoDB + OpenSearch."
            );
            expect(result.message).toContain("store data differently");
            expect(result.message).toContain(
                "put <Infra.Core.OpenSearch enabled /> back in your webiny.config.tsx"
            );
            expect(result.ranPulumi).toBe(false);
        });

        it.each([
            ["after", withOpenSearch],
            ["before", withOpenSearchFirst]
        ])("is refused when OpenSearch is added %s DynamoDB", async (_, config) => {
            const result = await deployApp(app, config, DEPLOYED_DYNAMO_DB);

            expect(result.reason).toBe(
                "Cannot deploy with OpenSearch. The Core application was deployed with DynamoDB only."
            );
            expect(result.message).toContain("store data differently");
            expect(result.message).toContain(
                "remove <Infra.Core.OpenSearch enabled /> from your webiny.config.tsx"
            );
            expect(result.ranPulumi).toBe(false);
        });

        it("is refused on a core whose output records only its database setup", async () => {
            const removed = await deployApp(app, dynamoDb, { databaseSetup: "ddb+os" });
            const added = await deployApp(app, withOpenSearch, { databaseSetup: "ddb" });

            expect(removed.reason).toContain("Cannot deploy without OpenSearch.");
            expect(added.reason).toContain("Cannot deploy with OpenSearch.");
        });

        it("is refused when no main storage is declared, naming the lines to add", async () => {
            const added = await deployApp(app, <OpenSearch enabled />, DEPLOYED_DYNAMO_DB);
            const none = await deployApp(app, null, DEPLOYED_DYNAMO_DB);
            const lostBoth = await deployApp(app, null, DEPLOYED_DYNAMO_DB_OPENSEARCH);

            for (const result of [added, none, lostBoth]) {
                expect(result.reason).toBe("Your project config declares no main storage.");
                expect(result.ranPulumi).toBe(false);
            }
            expect(added.message).toContain(
                "Add <Infra.Core.DynamoDb /> to your webiny.config.tsx"
            );
            expect(lostBoth.message).toContain(
                "Add <Infra.Core.DynamoDb /> and <Infra.Core.OpenSearch enabled /> to your webiny.config.tsx"
            );
        });

        it("runs Pulumi when the preset stays the same", async () => {
            expect(await deployApp(app, withOpenSearch, DEPLOYED_DYNAMO_DB_OPENSEARCH)).toEqual({
                ranPulumi: true
            });
            expect(await deployApp(app, dynamoDb, DEPLOYED_DYNAMO_DB)).toEqual({ ranPulumi: true });
            expect(await deployApp(app, withOpenSearchDisabled, DEPLOYED_DYNAMO_DB)).toEqual({
                ranPulumi: true
            });
        });
    });

    it("lets a first core deploy choose DynamoDB + OpenSearch", async () => {
        const config = (
            <>
                <DynamoDb />
                <OpenSearch enabled />
            </>
        );

        expect(await deployCore(config)).toEqual({ ranPulumi: true });
    });
});
