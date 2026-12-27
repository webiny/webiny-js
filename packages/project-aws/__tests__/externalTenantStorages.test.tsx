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
    DynamoDb,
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
import { addTenantStorageEntries } from "~/pulumi/apps/api/ApiTenantStorages.js";
import { ApiTenantStoragesSecret } from "~/pulumi/apps/api/ApiTenantStoragesSecret.js";
import type { TenantStorageOutput } from "~/pulumi/apps/common/CoreOutput.js";
import { PostgresDatabaseConfig } from "~/pulumi/apps/extensions/PostgresDatabaseConfig.js";
import { ExternalPostgresConfig } from "~/pulumi/apps/extensions/ExternalPostgresConfig.js";
import { WEB_FUNCTION_RDS_CA_CERTS } from "~/extensions/Postgres/rdsCaBundle.js";
import { renderAwsConfig, toProjectConfig, useHostingType } from "./renderAwsConfig.js";

/**
 * `ExternalTenantStorage`: an extra storage in a Postgres database Webiny doesn't create, which a
 * Postgres provider's storage component renders. The deploy treats it as every extra storage (ids,
 * storages line, removal guard, the API's build and schema setup) and creates nothing for it; the
 * provider adds its entry to the API's tenant storages' secret itself.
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

const COMPONENT = "<Infra.Core.TenantStorage.Acme>";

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
        const config = await renderAwsConfig(
            <>
                <DynamoDb />
                {children}
            </>
        );
        return toProjectConfig(config);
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
            expect(result.message).toContain("<Infra.Core.TenantStorage.AuroraPostgres>");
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
                `<Infra.Core.TenantStorage.AuroraPostgres> and ${COMPONENT} both have the id "eu".`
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
                ["pg-eu", "<Infra.Core.TenantStorage.AuroraPostgres>", undefined],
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
                guard(
                    [{ ...aurora, component: "<Infra.Core.TenantStorage.AuroraPostgres>" }],
                    swapped
                )
            );
            expect(result.reason).toBe(
                `Storage \`pg-eu\` of <Infra.Core.TenantStorage.AuroraPostgres> is now declared by ${COMPONENT}, but wasn't retired.`
            );
            expect(result.message).toContain(
                "put its <Infra.Core.TenantStorage.AuroraPostgres> back"
            );

            // A core deployed before storages recorded their component had Aurora ones only.
            await failure(guard([aurora], swapped));

            // Retired first, its tenants were moved: the swap goes on.
            await guard(
                [
                    {
                        ...aurora,
                        retired: true,
                        component: "<Infra.Core.TenantStorage.AuroraPostgres>"
                    }
                ],
                swapped
            );
        });

        /*
         * Before the components moved to `Infra.Core.TenantStorage`, a core recorded them as
         * `<Infra.TenantStorage.*>`.
         */
        describe("with a core deployed with the components' old names", () => {
            const OLD_AURORA = {
                id: "pg-eu",
                label: "Postgres EU",
                retired: false,
                family: "Aurora Postgres",
                component: "<Infra.TenantStorage.AuroraPostgres>"
            };
            const OLD_ACME = {
                id: "acme-eu",
                label: "Acme acme-eu",
                retired: false,
                family: "Acme Postgres",
                component: "<Infra.TenantStorage.Acme>",
                external: true
            };

            it("passes while its storages are declared unchanged", async () => {
                await expect(
                    guard(
                        [OLD_AURORA, OLD_ACME],
                        <>
                            <Vpc enabled />
                            <TenantStorageAuroraPostgres id="pg-eu" label="Postgres EU" />
                            <Acme id="acme-eu" />
                        </>
                    )
                ).resolves.toBeUndefined();
            });

            it("passes while a storage's provider still declares its component by the old name", async () => {
                const declared = (
                    <ExternalTenantStorage
                        id={OLD_ACME.id}
                        label={OLD_ACME.label}
                        family={OLD_ACME.family}
                        component={OLD_ACME.component}
                    />
                );
                await expect(guard([OLD_ACME], declared)).resolves.toBeUndefined();
                await expect(
                    guard([{ ...OLD_ACME, component: COMPONENT }], declared)
                ).resolves.toBeUndefined();
            });

            it("refuses to swap a storage for another kind, by the components' new names", async () => {
                const toExternal = await failure(guard([OLD_AURORA], <Acme id="pg-eu" />));
                expect(toExternal.reason).toBe(
                    `Storage \`pg-eu\` of <Infra.Core.TenantStorage.AuroraPostgres> is now declared by ${COMPONENT}, but wasn't retired.`
                );
                expect(toExternal.message).toContain(
                    "put its <Infra.Core.TenantStorage.AuroraPostgres> back"
                );
                expect(toExternal.message).not.toContain("<Infra.TenantStorage.");

                const toAurora = await failure(
                    guard(
                        [OLD_ACME],
                        <>
                            <Vpc enabled />
                            <TenantStorageAuroraPostgres id="acme-eu" label="Postgres EU" />
                        </>
                    )
                );
                expect(toAurora.reason).toBe(
                    `Storage \`acme-eu\` of ${COMPONENT} is now declared by <Infra.Core.TenantStorage.AuroraPostgres>, but wasn't retired.`
                );
            });

            it("refuses to remove a storage, naming the component to put back by its new name", async () => {
                const result = await failure(guard([OLD_ACME], null));
                expect(result.reason).toBe("Storage `acme-eu` was removed but not retired.");
                expect(result.message).toContain(`put its ${COMPONENT} back`);
            });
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
                `Storage \`acme-eu\` of ${COMPONENT} is now declared by <Infra.Core.TenantStorage.AuroraPostgres>, but wasn't retired.`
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

        /* The api app with only its tenant storages' secret, for the core's `storages` output. */
        const createStoragesSecret = (storages: TenantStorageOutput[]) => {
            const app = {
                env: { isProduction: false },
                getModule: () => pulumi.output({ storages }),
                addResource: (_: unknown, resource: { config: Record<string, any> }) => ({
                    raw: resource.config,
                    config: {
                        secretString: (modify: (current: unknown) => unknown) => {
                            const current = pulumi.output(resource.config.secretString);
                            resource.config.secretString = current.apply(value =>
                                pulumi.output(modify(value))
                            );
                        }
                    },
                    output: {}
                })
            };
            const tenantStoragesSecret = ApiTenantStoragesSecret.run(app as never, undefined);
            const version = tenantStoragesSecret.version as unknown as {
                raw: { secretString: pulumi.Output<string> };
            };
            return {
                app: { resources: { tenantStoragesSecret } } as unknown as ApiPulumiApp,
                entries: async (): Promise<Array<{ id: string }>> => {
                    return JSON.parse(await resolve(version.raw.secretString));
                }
            };
        };

        it("gives the web function the RDS certificates only with an Aurora storage", () => {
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

        it("lets a provider add its entries to the secret, after the core's clusters", async () => {
            const api = createStoragesSecret([AURORA_STORAGE, EXTERNAL_STORAGE]);

            addTenantStorageEntries(api.app, [
                {
                    id: "acme-eu",
                    label: "Acme EU",
                    retired: false,
                    type: "postgres",
                    connection: { WEBINY_PG_SECRET_ARN: pulumi.output("acme-eu.secret") }
                }
            ]);

            const entries = await api.entries();
            // The core's `storages` output has the external one too, with no connection.
            expect(entries.map(entry => entry.id)).toEqual(["pg-eu", "acme-eu"]);
            expect(entries[1]).toEqual({
                id: "acme-eu",
                label: "Acme EU",
                retired: false,
                type: "postgres",
                connection: { WEBINY_PG_SECRET_ARN: "acme-eu.secret" }
            });
        });

        it("keeps the entries of two providers, each adding its own", async () => {
            const api = createStoragesSecret([EXTERNAL_STORAGE]);
            for (const id of ["acme-eu", "other-us"]) {
                addTenantStorageEntries(api.app, [
                    { id, label: id, retired: false, type: "postgres", connection: {} }
                ]);
            }
            const entries = await api.entries();
            expect(entries.map(entry => entry.id)).toEqual(["acme-eu", "other-us"]);
        });

        it("refuses a provider's entries when the config declares no storage", () => {
            const app = { resources: { tenantStoragesSecret: null } } as unknown as ApiPulumiApp;
            const entry = {
                id: "acme-eu",
                label: "Acme EU",
                retired: false,
                type: "postgres" as const,
                connection: {}
            };
            expect(() => addTenantStorageEntries(app, [entry])).toThrow(
                "The api app has no tenant storages' secret"
            );
            expect(() => addTenantStorageEntries(app, [])).not.toThrow();
        });
    });
});
