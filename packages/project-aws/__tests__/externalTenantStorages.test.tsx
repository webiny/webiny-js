import React from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as pulumi from "@pulumi/pulumi";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import type {
    GetProductionEnvironments,
    GetProjectConfigService,
    ProjectSdkParamsService,
    UiService
} from "@webiny/project/abstractions/index.js";
import type { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import {
    ExternalTenantStorage,
    TenantStorageAuroraPostgres,
    Vpc
} from "@webiny/project-extensions-aws/extensions/index.js";
import { CoreVpc } from "~/pulumi/apps/core/CoreVpc.js";
import type { CorePulumiApp } from "~/pulumi/apps/core/createCorePulumiApp.js";
import type { ApiPulumiApp } from "~/pulumi/apps/api/createApiPulumiApp.js";
import { ValidateTenantStoragesBeforeCoreDeployImpl } from "~/extensions/ProjectAws/TenantStorages/ValidateTenantStoragesBeforeCoreDeploy.js";
import { EnsureStoragesNotRemovedImpl } from "~/extensions/ProjectAws/TenantStorages/EnsureStoragesNotRemoved.js";
import { addTenantStorageClusters } from "~/extensions/ProjectAws/TenantStorages/AddTenantStorages.js";
import {
    hasAuroraTenantStorages,
    hasTenantStorages
} from "~/extensions/ProjectAws/TenantStorages/ApplyTenantStoragesApiEntry.js";
import {
    getTenantStoragesLambdaEnv,
    getTenantStoragesLambdaEnvFromCore,
    TENANT_STORAGES_ENV
} from "~/pulumi/apps/api/ApiSchemaSetup.js";
import { addTenantStorageEntries } from "~/pulumi/apps/api/ApiTenantStorages.js";
import { PostgresDatabaseConfig } from "~/pulumi/apps/extensions/PostgresDatabaseConfig.js";
import { ExternalPostgresConfig } from "~/pulumi/apps/extensions/ExternalPostgresConfig.js";
import { WEB_FUNCTION_RDS_CA_CERTS } from "~/extensions/Postgres/rdsCaBundle.js";
import { renderAwsConfig, toProjectConfig, useHostingType } from "./renderAwsConfig.js";

/**
 * `ExternalTenantStorage`: an extra storage in a Postgres database Webiny doesn't create, which a
 * Postgres provider's storage component renders. The deploy treats it as every extra storage (ids,
 * storages line, removal guard, the API's build and schema setup) and creates nothing for it; the
 * provider adds its entry to the API functions' `WEBINY_TENANT_STORAGES` itself.
 */

const resolve = <T,>(value: pulumi.Input<T>): Promise<T> => {
    return new Promise(done => pulumi.output(value).apply(done as (value: unknown) => void));
};

const getProjectConfigService = (projectConfig: IProjectConfigModel) =>
    ({ execute: async () => projectConfig }) as unknown as GetProjectConfigService.Interface;

const failure = async (promise: Promise<unknown>) => {
    try {
        await promise;
    } catch (error) {
        const graceful = error as Error & { cause?: Error };
        return { reason: graceful.cause?.message ?? graceful.message, message: graceful.message };
    }
    throw new Error("Expected the check to fail, and it passed.");
};

const COMPONENT = "<Infra.TenantStorage.Acme>";

/* A provider's storage, as its component renders it. */
const Acme = (props: { id: string; label?: string; retired?: boolean }) => (
    <ExternalTenantStorage
        id={props.id}
        label={props.label ?? `Acme ${props.id}`}
        retired={props.retired}
        family="Acme Postgres"
        component={COMPONENT}
    />
);

describe("an external tenant storage in an AWS project", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("aws");
    });

    afterEach(() => {
        restoreHostingType();
    });

    const render = async (children: React.ReactNode) => {
        return toProjectConfig(await renderAwsConfig(children));
    };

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
        it("counts as a tenant storage for the API's build, but not as an Aurora one", async () => {
            const config = await render(<Acme id="acme-eu" />);
            expect(hasTenantStorages(config)).toBe(true);
            expect(hasAuroraTenantStorages(config)).toBe(false);
        });
    });

    describe("the checks before deploy core", () => {
        it("print it in the storages line with its provider's family", async () => {
            const lines = await validate(await render(<Acme id="acme-eu" label="Acme EU" />));
            expect(lines).toEqual([
                `Storages: default = DynamoDB (root); acme-eu = Acme Postgres "Acme EU"`
            ]);
        });

        it("need no VPC for it: its database has a network of its own", async () => {
            await expect(validate(await render(<Acme id="acme-eu" />))).resolves.toBeDefined();
        });

        it("still need a VPC for an Aurora storage next to it", async () => {
            const result = await failure(
                validate(
                    await render(
                        <>
                            <Acme id="acme-eu" />
                            <TenantStorageAuroraPostgres id="pg-eu" label="Postgres EU" />
                        </>
                    )
                )
            );
            expect(result.reason).toBe("Cannot deploy Postgres without a VPC.");
            expect(result.message).toContain("<Infra.TenantStorage.AuroraPostgres>");
        });

        it("refuse an id an Aurora storage has: ids are unique across every kind", async () => {
            const result = await failure(
                validate(
                    await render(
                        <>
                            <Vpc enabled />
                            <TenantStorageAuroraPostgres id="eu" label="Aurora EU" />
                            <Acme id="eu" />
                        </>
                    )
                )
            );
            expect(result.message).toContain(
                `<Infra.TenantStorage.AuroraPostgres> and ${COMPONENT} both have the id "eu".`
            );
        });

        it.each([
            ["default", /can't use the id "default"/],
            ["Acme_EU", /isn't a lowercase slug/],
            ["storage-with-a-very-long-id", /longer than 20 characters/]
        ])("refuse the id %s, naming the provider's component", async (id, message) => {
            const result = await failure(validate(await render(<Acme id={id} />)));
            expect(result.message).toMatch(message);
            expect(result.message).toContain(COMPONENT);
        });

        it("count it in the API functions' environment budget", async () => {
            const many = Array.from({ length: 6 }, (_, index) => (
                <Acme key={index} id={`acme-${index}`} label={`Acme storage number ${index}`} />
            ));
            const result = await failure(validate(await render(<>{many}</>)));
            expect(result.message).toMatch(/don't fit in the API functions' environment/);
        });
    });

    describe("the core app", () => {
        const createFakeCore = () => {
            const resources: unknown[] = [];
            const outputs: Record<string, unknown> = {};
            const coreVpc = {
                vpc: { output: { defaultSecurityGroupId: "sg-core-default" } },
                subnets: { private: [{ output: { id: "subnet-1" } }] }
            };
            const app = {
                env: { name: "dev", isProduction: false },
                addResource(type: unknown, resource: { name: string }) {
                    resources.push({ type, ...resource });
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

        it("creates nothing for it, and records it as external in the storages output", async () => {
            const fake = createFakeCore();
            addTenantStorageClusters(fake.app, await render(<Acme id="acme-eu" retired />));

            expect(fake.resources).toEqual([]);
            expect(await resolve(fake.outputs.storages as pulumi.Input<unknown>)).toEqual([
                {
                    id: "acme-eu",
                    label: "Acme acme-eu",
                    retired: true,
                    family: "Acme Postgres",
                    component: COMPONENT,
                    external: true
                }
            ]);
        });

        it("records it after the Aurora storages, each with its component", async () => {
            const fake = createFakeCore();
            const config = await render(
                <>
                    <Vpc enabled />
                    <Acme id="acme-eu" />
                    <TenantStorageAuroraPostgres id="pg-eu" label="Postgres EU" />
                </>
            );
            addTenantStorageClusters(fake.app, config, { getEngineVersion: () => "17.4" });

            const storages = (await resolve(
                fake.outputs.storages as pulumi.Input<unknown>
            )) as Array<Record<string, unknown>>;
            expect(
                storages.map(storage => [storage.id, storage.component, storage.external])
            ).toEqual([
                ["pg-eu", "<Infra.TenantStorage.AuroraPostgres>", undefined],
                ["acme-eu", COMPONENT, true]
            ]);
            expect(storages[0].pgWriterHost).toBe("storage-pg-eu-pg-db.endpoint");
        });
    });

    describe("the deploy guard", () => {
        const guard = async (
            deployed: Array<Record<string, unknown>>,
            children: React.ReactNode
        ) => {
            return new EnsureStoragesNotRemovedImpl(
                {
                    execute: async () => ({ storages: deployed })
                } as unknown as CoreStackOutputService.Interface,
                getProjectConfigService(await render(children)),
                { get: () => ({ env: "dev" }) } as unknown as ProjectSdkParamsService.Interface,
                {
                    execute: async () => ["prod"]
                } as unknown as GetProductionEnvironments.Interface,
                { warning: () => undefined } as unknown as UiService.Interface
            ).execute();
        };

        it("refuses to remove one that wasn't retired, naming its component", async () => {
            const result = await failure(
                guard(
                    [{ id: "acme-eu", retired: false, component: COMPONENT, external: true }],
                    null
                )
            );
            expect(result.reason).toBe("Storage `acme-eu` was removed but not retired.");
            expect(result.message).toContain(`put its ${COMPONENT} back`);
        });

        it("lets one that was retired be removed, and passes while it's declared", async () => {
            await guard(
                [{ id: "acme-eu", retired: true, component: COMPONENT, external: true }],
                null
            );
            await guard(
                [{ id: "acme-eu", retired: false, component: COMPONENT, external: true }],
                <Acme id="acme-eu" />
            );
        });

        it("refuses to swap an Aurora storage that wasn't retired for an external one of the same id", async () => {
            const aurora = { id: "pg-eu", label: "Postgres EU", retired: false };
            const swapped = <Acme id="pg-eu" />;

            const result = await failure(
                guard([{ ...aurora, component: "<Infra.TenantStorage.AuroraPostgres>" }], swapped)
            );
            expect(result.reason).toBe(
                `Storage \`pg-eu\` of <Infra.TenantStorage.AuroraPostgres> is now declared by ${COMPONENT}, but wasn't retired.`
            );
            expect(result.message).toContain("put its <Infra.TenantStorage.AuroraPostgres> back");

            // A core deployed before storages recorded their component had Aurora ones only.
            await failure(guard([aurora], swapped));

            // Retired first, its tenants were moved: the swap goes on.
            await guard(
                [{ ...aurora, retired: true, component: "<Infra.TenantStorage.AuroraPostgres>" }],
                swapped
            );
        });

        it("refuses to swap an external storage that wasn't retired for an Aurora one of the same id", async () => {
            const result = await failure(
                guard(
                    [{ id: "acme-eu", retired: false, component: COMPONENT, external: true }],
                    <>
                        <Vpc enabled />
                        <TenantStorageAuroraPostgres id="acme-eu" label="Postgres EU" />
                    </>
                )
            );
            expect(result.reason).toBe(
                `Storage \`acme-eu\` of ${COMPONENT} is now declared by <Infra.TenantStorage.AuroraPostgres>, but wasn't retired.`
            );
        });
    });

    describe("the api app", () => {
        const AURORA_STORAGE = {
            id: "pg-eu",
            label: "Postgres EU",
            retired: false,
            pgWriterHost: "pg-eu.writer",
            pgReaderHost: undefined,
            pgProxyHost: undefined,
            pgPort: 5432,
            pgDatabase: "webiny",
            pgUser: "webiny",
            pgSecretArn: "pg-eu.secret"
        };
        const EXTERNAL_STORAGE = {
            id: "acme-eu",
            label: "Acme EU",
            retired: false,
            external: true
        } as typeof AURORA_STORAGE & { external: true };

        it("connects the core's clusters itself and leaves external storages to their provider", () => {
            const entries = JSON.parse(
                getTenantStoragesLambdaEnv([AURORA_STORAGE, EXTERNAL_STORAGE])
            ) as Array<{ id: string }>;
            expect(entries.map(entry => entry.id)).toEqual(["pg-eu"]);
            expect(JSON.parse(getTenantStoragesLambdaEnv([EXTERNAL_STORAGE]))).toEqual([]);
        });

        it("gives the functions the RDS certificates only with an Aurora storage", () => {
            const core = pulumi.output({ storages: [EXTERNAL_STORAGE] });
            expect(
                getTenantStoragesLambdaEnvFromCore(core, { auroraStorages: false })
            ).not.toHaveProperty("NODE_EXTRA_CA_CERTS");
            expect(getTenantStoragesLambdaEnvFromCore(core)).toHaveProperty("NODE_EXTRA_CA_CERTS");

            const external = new ExternalPostgresConfig({ storageFamily: "Acme", poolSize: 8 });
            expect(
                PostgresDatabaseConfig.webFunctionEnv(external, {
                    tenantStorages: true,
                    auroraTenantStorages: false
                })
            ).toEqual({ WEBINY_PG_POOL_MAX: "8" });
            expect(
                PostgresDatabaseConfig.webFunctionEnv(undefined, {
                    tenantStorages: true,
                    auroraTenantStorages: true
                })
            ).toEqual({
                WEBINY_PG_POOL_MAX: "16",
                NODE_EXTRA_CA_CERTS: WEB_FUNCTION_RDS_CA_CERTS
            });
        });

        it("lets a provider add its entries after the core's, on every function that connects", async () => {
            const env = (variables: Record<string, string>) => ({ environment: { variables } });
            const functions: Record<string, { raw: Record<string, any>; config: any }> = {};
            const fn = (name: string) => {
                const raw: Record<string, any> = env({
                    [TENANT_STORAGES_ENV]: JSON.stringify([{ id: "pg-eu" }]),
                    OTHER: "kept"
                });
                functions[name] = {
                    raw,
                    config: {
                        environment: (modify: (current: unknown) => unknown) => {
                            raw.environment = pulumi
                                .output(raw.environment)
                                .apply(current => pulumi.output(modify(current)));
                        }
                    }
                };
                return functions[name];
            };
            const app = {
                resources: {
                    graphql: { functions: { graphql: fn("graphql") } },
                    graphqlStream: { functions: { graphqlStream: fn("graphql-stream") } },
                    backgroundTask: { backgroundTask: fn("background-task") },
                    schemaSetup: { functions: { schemaSetup: fn("schema-setup") } }
                }
            } as unknown as ApiPulumiApp;

            addTenantStorageEntries(app, [
                {
                    id: "acme-eu",
                    label: "Acme EU",
                    retired: false,
                    type: "postgres",
                    connection: { WEBINY_PG_SECRET_ARN: pulumi.output("acme-eu.secret") }
                }
            ]);

            for (const name of Object.keys(functions)) {
                const { variables } = (await resolve(functions[name].raw.environment)) as {
                    variables: Record<string, string>;
                };
                expect(variables.OTHER, name).toBe("kept");
                expect(JSON.parse(variables[TENANT_STORAGES_ENV]), name).toEqual([
                    { id: "pg-eu" },
                    {
                        id: "acme-eu",
                        label: "Acme EU",
                        retired: false,
                        type: "postgres",
                        connection: { WEBINY_PG_SECRET_ARN: "acme-eu.secret" }
                    }
                ]);
            }
        });
    });
});
