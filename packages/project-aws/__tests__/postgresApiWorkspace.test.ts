import path from "path";
import fs from "fs";
import os from "os";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import {
    BuildAppWorkspaceService,
    GetApp,
    GetProjectConfigService,
    LoggerService
} from "@webiny/project/abstractions/index.js";
import { DatabaseSetup } from "@webiny/project/extensions/index.js";
import { PulumiOpenSearch } from "@webiny/project-extensions-aws/extensions/index.js";
import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { ReplaceApiLambdaFnHandlers } from "~/extensions/Postgres/ReplaceApiLambdaFnHandlers.js";
import { ReplaceApiLambdaFnHandlers as ReplaceWithOpenSearchHandlers } from "~/extensions/OpenSearch/ReplaceApiLambdaFnHandlers.js";
import { ApplyTenantStoragesApiEntry } from "~/extensions/ProjectAws/TenantStorages/ApplyTenantStoragesApiEntry.js";
import { toProjectConfig } from "./renderAwsConfig.js";

const DDB_ENTRY = `export const handler = createAwsDdbApiHandler({ extensions });`;

const PG_EU = { id: "pg-eu", label: "Postgres EU" };

describe("the api workspace's entry", () => {
    let tmp: string;
    let container: Container;

    const workspaceOf = (appName: string) => path.join(tmp, appName);
    const entryOf = (appName: string, file = "index.ts") =>
        path.join(workspaceOf(appName), "graphql/src", file);

    /*
     * The project's database setup (what `<Infra.Core.DynamoDb />` and
     * `<Infra.Core.AuroraPostgres />` render), its `<Infra.Core.TenantStorage.AuroraPostgres>`s and
     * its `<Infra.Core.OpenSearch>`.
     */
    const useConfig = (
        setupName: string | undefined,
        storages: (typeof PG_EU & { default?: boolean })[] = [],
        openSearch = false
    ) => {
        const config: Record<string, unknown> = {
            [TenantStorageAuroraPostgres.def.type]: storages,
            [PulumiOpenSearch.def.type]: { enabled: openSearch }
        };
        if (setupName) {
            config[DatabaseSetup.def.type] = { setupName };
        }
        const projectConfig = toProjectConfig(config);
        container.registerInstance(GetProjectConfigService, {
            execute: async () => projectConfig
        } as unknown as GetProjectConfigService.Interface);
    };

    beforeEach(() => {
        tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pg-workspace-"));
        container = new Container();

        // The workspace the base service (and project-aws's own decorator) leaves: the DynamoDB entry.
        container.registerInstance(BuildAppWorkspaceService, {
            async execute(appName) {
                fs.mkdirSync(path.dirname(entryOf(appName)), { recursive: true });
                fs.writeFileSync(entryOf(appName), DDB_ENTRY);
            }
        });
        container.registerInstance(GetApp, {
            execute: (appName: string) =>
                ({
                    paths: { workspaceFolder: { toString: () => workspaceOf(appName) } }
                }) as unknown as ReturnType<GetApp.Interface["execute"]>
        } as GetApp.Interface);
        container.registerInstance(LoggerService, {
            debug: () => {}
        } as unknown as LoggerService.Interface);
    });

    afterEach(() => {
        fs.rmSync(tmp, { recursive: true, force: true });
    });

    describe("with <Infra.Core.AuroraPostgres />", () => {
        beforeEach(() => {
            useConfig("pg");
            container.registerDecorator(ApplyTenantStoragesApiEntry);
            container.registerDecorator(ReplaceApiLambdaFnHandlers);
        });

        it("exports both handlers from @webiny/api-composition-aws-pg in the api entry", async () => {
            await container.resolve(BuildAppWorkspaceService).execute("api");

            const entry = fs.readFileSync(entryOf("api"), "utf8");
            expect(entry).toContain(`from "@webiny/api-composition-aws-pg"`);
            expect(entry).toContain(
                "export const handler = createAwsPgApiHandler({ extensions });"
            );
            expect(entry).toContain(
                "export const streamHandler = createAwsPgStreamApiHandler({ extensions });"
            );
        });

        it("leaves every other app's workspace alone", async () => {
            await container.resolve(BuildAppWorkspaceService).execute("core");
            await container.resolve(BuildAppWorkspaceService).execute("admin");

            expect(fs.readFileSync(entryOf("core"), "utf8")).toBe(DDB_ENTRY);
            expect(fs.readFileSync(entryOf("admin"), "utf8")).toBe(DDB_ENTRY);
        });
    });

    describe("with a <Infra.Core.TenantStorage.AuroraPostgres>", () => {
        const expectEntry = (handlerPackage: string, handler: string, web: string) => {
            const entry = fs.readFileSync(entryOf("api"), "utf8");
            expect(entry).toContain(`from "${handlerPackage}"`);
            expect(entry).toContain("const tenantStorages = createAwsPgTenantStorages();");
            expect(entry).toContain(
                `export const handler = ${handler}({ extensions, tenantStorages });`
            );
            const webEntry = fs.readFileSync(entryOf("api", "web.ts"), "utf8");
            expect(webEntry).toContain(
                `${web}({ extensions, tenantStorages: createAwsPgTenantStorages() })`
            );
        };

        it("adds the storages to the DynamoDB handlers on a DynamoDB default", async () => {
            useConfig("ddb", [PG_EU]);
            container.registerDecorator(ApplyTenantStoragesApiEntry);

            await container.resolve(BuildAppWorkspaceService).execute("api");

            expectEntry(
                "@webiny/api-composition-aws-ddb",
                "createAwsDdbApiHandler",
                "startAwsDdbWebApi"
            );
        });

        it.each([
            ["before", true],
            ["after", false]
        ])(
            "adds the storages to the DynamoDB + OpenSearch handlers, with the OpenSearch decorator registered %s it",
            async (_, openSearchFirst) => {
                useConfig("ddb", [PG_EU], true);
                if (openSearchFirst) {
                    container.registerDecorator(ReplaceWithOpenSearchHandlers);
                }
                container.registerDecorator(ApplyTenantStoragesApiEntry);
                if (!openSearchFirst) {
                    container.registerDecorator(ReplaceWithOpenSearchHandlers);
                }

                await container.resolve(BuildAppWorkspaceService).execute("api");

                expectEntry(
                    "@webiny/api-composition-aws-ddb-os",
                    "createAwsDdbOsApiHandler",
                    "startAwsDdbOsWebApi"
                );
            }
        );

        it.each([
            ["before", true],
            ["after", false]
        ])(
            "adds the storages to the Postgres handlers on a Postgres default, with its decorator registered %s it",
            async (_, postgresFirst) => {
                useConfig("pg", [PG_EU]);
                if (postgresFirst) {
                    container.registerDecorator(ReplaceApiLambdaFnHandlers);
                }
                container.registerDecorator(ApplyTenantStoragesApiEntry);
                if (!postgresFirst) {
                    container.registerDecorator(ReplaceApiLambdaFnHandlers);
                }

                await container.resolve(BuildAppWorkspaceService).execute("api");

                expectEntry(
                    "@webiny/api-composition-aws-pg",
                    "createAwsPgApiHandler",
                    "startAwsPgWebApi"
                );
            }
        );

        it("gets the entry without a main storage when one is marked with `default`", async () => {
            useConfig(undefined, [{ ...PG_EU, default: true }]);
            container.registerDecorator(ApplyTenantStoragesApiEntry);

            await container.resolve(BuildAppWorkspaceService).execute("api");

            const entry = fs.readFileSync(entryOf("api"), "utf8");
            expect(entry).toContain(
                "export const handler = createAwsPgTenantStoragesApiHandler({ extensions });"
            );
            expect(entry).toContain(
                "export const streamHandler = createAwsPgTenantStoragesStreamApiHandler({ extensions });"
            );
            const webEntry = fs.readFileSync(entryOf("api", "web.ts"), "utf8");
            expect(webEntry).toContain("startAwsPgTenantStoragesWebApi({ extensions })");
        });

        it.each([
            ["no database component", false],
            ["only OpenSearch", true]
        ])("fails with %s, naming the line to add", async (_, openSearch) => {
            useConfig(undefined, [PG_EU], openSearch);
            container.registerDecorator(ApplyTenantStoragesApiEntry);

            await expect(
                container.resolve(BuildAppWorkspaceService).execute("api")
            ).rejects.toThrow("Add <Infra.Core.DynamoDb /> to your webiny.config.tsx");
        });

        it("says to put a deployed project's default storage back when none is declared", async () => {
            useConfig(undefined, [PG_EU]);
            container.registerDecorator(ApplyTenantStoragesApiEntry);

            await expect(
                container.resolve(BuildAppWorkspaceService).execute("api")
            ).rejects.toThrow("put the default storage it was deployed with back");
        });

        it("changes nothing without a declaration", async () => {
            useConfig("ddb");
            container.registerDecorator(ApplyTenantStoragesApiEntry);

            await container.resolve(BuildAppWorkspaceService).execute("api");

            expect(fs.readFileSync(entryOf("api"), "utf8")).toBe(DDB_ENTRY);
        });
    });
});
