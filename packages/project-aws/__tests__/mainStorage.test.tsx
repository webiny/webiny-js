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
import { Vpc } from "@webiny/project-extensions-aws/extensions/index.js";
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

const TenantStorage = (props: { default?: boolean; retired?: boolean }) => (
    <ExternalTenantStorage
        id="acme-eu"
        label="Acme EU"
        family="Acme Postgres"
        component="<Infra.Core.TenantStorage.Acme>"
        {...props}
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
    });

    /* `default` is refused next to a main storage, on two storages, and on a retired one. */
    describe.each(["core", "api"] as const)("deploy %s with a `default` tenant storage", app => {
        const storage = (id: string, extra: { retired?: boolean } = {}) => (
            <ExternalTenantStorage
                key={id}
                id={id}
                label={id}
                family="Acme Postgres"
                component="<Infra.Core.TenantStorage.Acme>"
                default
                {...extra}
            />
        );

        it.each([
            [
                "next to a main storage",
                [
                    <React.Fragment key="main">
                        <DynamoDb />
                    </React.Fragment>,
                    storage("acme-eu")
                ],
                'your config declares <Infra.Core.DynamoDb /> and marks tenant storage "acme-eu" with `default`.'
            ],
            [
                "on two storages",
                [storage("acme-eu"), storage("acme-us")],
                'both "acme-eu" and "acme-us" are marked with `default`.'
            ],
            [
                "on a retired storage",
                [storage("acme-eu", { retired: true })],
                'Tenant storage "acme-eu" is marked with both `default` and `retired`.'
            ]
        ])("is refused %s", async (_, config, message) => {
            const result = await deployApp(app, config, DEPLOYED_DYNAMO_DB);
            expect(result.message).toContain(message);
            expect(result.ranPulumi).toBe(false);
        });
    });

    it("is refused on a first core deploy next to a `default` tenant storage", async () => {
        const result = await deployCore(
            <>
                <DynamoDb />
                <ExternalTenantStorage
                    id="acme-eu"
                    label="Acme EU"
                    family="Acme Postgres"
                    component="<Infra.Core.TenantStorage.Acme>"
                    default
                />
            </>
        );
        expect(result.reason).toBe(
            "Your project config declares a main storage and a default tenant storage."
        );
        expect(result.ranPulumi).toBe(false);
    });

    it("runs Pulumi on a first core deploy with a `default` tenant storage alone", async () => {
        const config = (
            <>
                <TenantStorage default />
                <ExternalTenantStorage
                    id="other-us"
                    label="Other US"
                    family="Other Postgres"
                    component="<Infra.Core.TenantStorage.Other>"
                />
            </>
        );
        expect(await deployCore(config)).toEqual({ ranPulumi: true });
    });

    it("tells a new project with tenant storages alone that it can mark one with `default`", async () => {
        const first = await deployCore(<TenantStorage />);
        const deployed = await deployCore(<TenantStorage />, DEPLOYED_DYNAMO_DB);

        expect(first.message).toContain("mark one <Infra.Core.TenantStorage.*> with `default`");
        expect(deployed.message).not.toContain("`default`");
    });

    /* Nothing copies a default storage's data yet, so a deployed project keeps the one it has. */
    describe.each(["core", "api"] as const)("deploy %s with another default storage", app => {
        const ACME = "<Infra.Core.TenantStorage.Acme>";
        const DEPLOYED_ACME = {
            databaseSetup: "pg",
            defaultStorageFamily: "Acme Postgres",
            defaultStorageComponent: ACME,
            storages: [
                {
                    id: "acme-eu",
                    label: "Acme EU",
                    retired: false,
                    family: "Acme Postgres",
                    component: ACME,
                    external: true,
                    default: true
                },
                {
                    id: "other-us",
                    label: "Other US",
                    retired: false,
                    family: "Other Postgres",
                    component: "<Infra.Core.TenantStorage.Other>",
                    external: true
                }
            ]
        };
        const OtherStorage = (props: { id?: string; default?: boolean }) => (
            <ExternalTenantStorage
                id={props.id ?? "other-us"}
                label="Other US"
                family="Other Postgres"
                component="<Infra.Core.TenantStorage.Other>"
                {...(props.default && { default: true })}
            />
        );

        const expectRefusal = async (
            config: React.ReactNode,
            deployed: Record<string, unknown>,
            wayBack: string
        ) => {
            const result = await deployApp(app, config, deployed);

            expect(result.reason).toBe("Moving the default storage isn't supported yet.");
            expect(result.message).toContain(`Change your webiny.config.tsx config file back: `);
            expect(result.message).toContain(`: ${wayBack}.`);
            // A default storage can't be retired, so nothing may suggest it.
            expect(result.message).not.toContain("mark it retired");
            expect(result.ranPulumi).toBe(false);
            return result.message;
        };

        it("runs Pulumi while the same storage has `default`", async () => {
            const config = (
                <>
                    <TenantStorage default />
                    <OtherStorage />
                </>
            );
            expect(await deployApp(app, config, DEPLOYED_ACME)).toEqual({ ranPulumi: true });
        });

        it.each([
            ["DynamoDB", DEPLOYED_DYNAMO_DB, "<Infra.Core.DynamoDb />"],
            [
                "DynamoDB + OpenSearch",
                DEPLOYED_DYNAMO_DB_OPENSEARCH,
                "<Infra.Core.DynamoDb /> and <Infra.Core.OpenSearch enabled />"
            ],
            ["Supabase", DEPLOYED_SUPABASE, "<Infra.Core.Supabase />"],
            ["an unrecorded Postgres", { databaseSetup: "pg" }, "<Infra.Core.AuroraPostgres />"]
        ])("is refused when %s, a main storage, was the default one", async (_, deployed, line) => {
            const message = await expectRefusal(
                <TenantStorage default />,
                deployed,
                `remove \`default\` from storage "acme-eu", and add ${line}`
            );
            expect(message).toContain(
                'Your config makes tenant storage "acme-eu" (Acme Postgres) the default storage.'
            );
        });

        it("is refused when `default` moves to another tenant storage", async () => {
            const message = await expectRefusal(
                <>
                    <TenantStorage />
                    <OtherStorage default />
                </>,
                DEPLOYED_ACME,
                'remove `default` from storage "other-us", and put `default` back on storage "acme-eu"'
            );
            expect(message).toContain(
                'deployed with tenant storage "acme-eu" (Acme Postgres) as its default storage'
            );
        });

        it("is refused when `default` is cleared", async () => {
            const message = await expectRefusal(
                <>
                    <TenantStorage />
                    <OtherStorage />
                </>,
                DEPLOYED_ACME,
                'put `default` back on storage "acme-eu"'
            );
            expect(message).toContain("Your config has no default storage.");
        });

        it("is refused when a main storage takes its place", async () => {
            await expectRefusal(
                <>
                    <DynamoDb />
                    <TenantStorage />
                    <OtherStorage />
                </>,
                DEPLOYED_ACME,
                'remove <Infra.Core.DynamoDb />, and put `default` back on storage "acme-eu"'
            );
            await expectRefusal(
                <>
                    <Supabase />
                    <TenantStorage />
                    <OtherStorage />
                </>,
                DEPLOYED_ACME,
                'remove <Infra.Core.Supabase />, and put `default` back on storage "acme-eu"'
            );
        });

        it("is refused when the default storage is removed, saying how to declare it again", async () => {
            await expectRefusal(
                <OtherStorage />,
                DEPLOYED_ACME,
                `declare storage "acme-eu" with ${ACME} again, marked with \`default\``
            );
        });

        it("is refused when the default storage is retired", async () => {
            await expectRefusal(
                <>
                    <TenantStorage retired />
                    <OtherStorage />
                </>,
                DEPLOYED_ACME,
                'put `default` back on storage "acme-eu" in place of `retired`'
            );
            const both = await deployApp(app, <TenantStorage default retired />, DEPLOYED_ACME);
            expect(both.message).toContain("so it can't be retired");
            expect(both.ranPulumi).toBe(false);
        });

        it("is refused when the default storage is swapped for another kind under its id", async () => {
            const message = await expectRefusal(
                <>
                    <OtherStorage id="acme-eu" default />
                </>,
                DEPLOYED_ACME,
                `declare storage "acme-eu" with ${ACME} again, marked with \`default\``
            );
            expect(message).toContain(
                'Your config makes tenant storage "acme-eu" (Other Postgres) the default storage.'
            );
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

    /*
     * Every main storage next to every other one. `deployed` is a core that runs on one of the two,
     * so only the second line can be why a deploy is refused.
     */
    describe.each(["core", "api"] as const)("deploy %s with two main storages", app => {
        const MAIN_STORAGES: Array<[string, React.ReactNode, Record<string, unknown>]> = [
            [
                "<Infra.Core.DynamoDb />",
                <React.Fragment key="ddb">
                    <DynamoDb />
                </React.Fragment>,
                DEPLOYED_DYNAMO_DB
            ],
            [
                "<Infra.Core.AuroraPostgres />",
                <AuroraPostgres key="aurora" />,
                {
                    databaseSetup: "pg",
                    defaultStorageFamily: "Aurora Postgres",
                    defaultStorageComponent: "<Infra.Core.AuroraPostgres />"
                }
            ],
            ["<Infra.Core.Supabase />", <Supabase key="supabase" />, DEPLOYED_SUPABASE],
            [
                "<Infra.Core.PlanetScale />",
                <ExternalPostgres
                    key="planetscale"
                    storageFamily="PlanetScale Postgres"
                    component="<Infra.Core.PlanetScale />"
                    poolSize={8}
                />,
                {
                    databaseSetup: "pg",
                    defaultStorageFamily: "PlanetScale Postgres",
                    defaultStorageComponent: "<Infra.Core.PlanetScale />"
                }
            ],
            [
                "Acme Postgres",
                <ExternalPostgres key="acme" storageFamily="Acme Postgres" poolSize={8} />,
                { databaseSetup: "pg", defaultStorageFamily: "Acme Postgres" }
            ]
        ];
        const PAIRS = MAIN_STORAGES.flatMap(first =>
            MAIN_STORAGES.filter(second => second !== first).map(
                second => [first[0], second[0], first, second] as const
            )
        );

        it.each(PAIRS)("is refused with %s before %s", async (_, __, first, second) => {
            const config = (
                <>
                    {first[1]}
                    {second[1]}
                    <TenantStorage />
                </>
            );

            for (const deployed of [first[2], second[2]]) {
                const result = await deployApp(app, config, deployed);

                expect(result.reason).toBe(
                    "Your project config declares more than one main storage."
                );
                expect(result.message).toContain(
                    `your config declares ${first[0]} and ${second[0]}.`
                );
                expect(result.message).toContain("<Infra.Core.TenantStorage.*>");
                expect(result.ranPulumi).toBe(false);
            }
        });

        it("names every one of them", async () => {
            const result = await deployApp(
                app,
                MAIN_STORAGES.map(([, line]) => line),
                DEPLOYED_DYNAMO_DB
            );

            expect(result.message).toContain(MAIN_STORAGES.map(([name]) => name).join(" and "));
        });

        it.each(MAIN_STORAGES)("is refused with %s twice", async (name, line, deployed) => {
            const config = (
                <>
                    <React.Fragment key="first">{line}</React.Fragment>
                    <React.Fragment key="second">{line}</React.Fragment>
                </>
            );
            const result = await deployApp(app, config, deployed);

            expect(result.reason).toBe("Your project config declares more than one main storage.");
            expect(result.message).toContain(`your config declares ${name} more than once.`);
            expect(result.ranPulumi).toBe(false);
        });

        it.each(MAIN_STORAGES)("runs Pulumi with %s once", async (_, line, deployed) => {
            // Aurora is refused without a VPC.
            const config = (
                <>
                    <Vpc enabled />
                    {line}
                </>
            );

            expect(await deployApp(app, config, deployed)).toEqual({ ranPulumi: true });
        });
    });

    it("refuses two main storages on a first deploy", async () => {
        const result = await deployCore(
            <>
                <AuroraPostgres />
                <Supabase />
            </>
        );

        expect(result.reason).toBe("Your project config declares more than one main storage.");
        expect(result.ranPulumi).toBe(false);
    });

    /* `deploy api` on its own runs no core step, so it makes the core's checks itself. */
    describe.each(["core", "api"] as const)("deploy %s with another main storage", app => {
        const POSTGRES_LINES: Array<[string, React.ReactNode]> = [
            ["<Infra.Core.AuroraPostgres />", <AuroraPostgres key="aurora" />],
            ["<Infra.Core.Supabase />", <Supabase key="supabase" />]
        ];

        it.each(POSTGRES_LINES)(
            "is refused when a deployed DynamoDB project moves to %s",
            async (name, line) => {
                const result = await deployApp(app, line, DEPLOYED_DYNAMO_DB);

                expect(result.reason).toBe(
                    'Cannot deploy with Postgres. The Core application was deployed with the "ddb" database setup.'
                );
                expect(result.message).toContain(
                    `(remove ${name} and add <Infra.Core.DynamoDb />)`
                );
                expect(result.ranPulumi).toBe(false);
            }
        );

        it("asks a deployed DynamoDB + OpenSearch project that moves to Postgres for both lines", async () => {
            const result = await deployApp(app, <Supabase />, DEPLOYED_DYNAMO_DB_OPENSEARCH);

            expect(result.message).toContain(
                "(remove <Infra.Core.Supabase /> and add <Infra.Core.DynamoDb /> and <Infra.Core.OpenSearch enabled />)"
            );
            expect(result.ranPulumi).toBe(false);
        });

        it.each([
            ["has no main storage", null, "(add <Infra.Core.Supabase />)"],
            [
                "moves to DynamoDB",
                <>
                    <DynamoDb />
                </>,
                "(remove <Infra.Core.DynamoDb /> and add <Infra.Core.Supabase />)"
            ]
        ])(
            "is refused when a deployed Postgres project %s, naming its own line",
            async (_, config, changeBack) => {
                const result = await deployApp(app, config, DEPLOYED_SUPABASE);

                expect(result.reason).toBe(
                    'Cannot deploy without Postgres. The Core application was deployed with the "pg" database setup.'
                );
                expect(result.message).toContain(changeBack);
                expect(result.ranPulumi).toBe(false);
            }
        );

        it("runs Pulumi when a deployed Postgres project keeps its line", async () => {
            expect(await deployApp(app, <Supabase />, DEPLOYED_SUPABASE)).toEqual({
                ranPulumi: true
            });
        });
    });

    it("leaves an API deploy before the first core deploy to the check that asks for the core", async () => {
        const result = await deployApp("api", null, null);

        expect(result.reason).toBe("Cannot deploy API before deploying Core.");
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
