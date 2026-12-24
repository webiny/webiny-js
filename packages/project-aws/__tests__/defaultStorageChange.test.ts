import { describe, expect, it } from "vitest";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import type {
    GetProductionEnvironments,
    GetProjectConfigService,
    ProjectSdkParamsService,
    UiService
} from "@webiny/project/abstractions/index.js";
import type { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { DatabaseSetup } from "@webiny/project/extensions/index.js";
import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/ExternalPostgres.js";
import { PulumiOpenSearch } from "@webiny/project-extensions-aws/extensions/PulumiOpenSearch.js";
import { WarnOnDefaultStorageChangeImpl } from "~/extensions/ProjectAws/WarnOnDefaultStorageChange.js";
import { EnsurePostgresSetupUnchangedImpl } from "~/extensions/ProjectAws/EnsurePostgresSetupUnchanged.js";
import { DefaultStorage } from "~/pulumi/apps/extensions/DefaultStorage.js";

/**
 * Switching the default storage stays allowed: a core deploy whose default storage family changed
 * goes ahead, and warns that no data moves and what happens to an Aurora cluster nothing uses any
 * more. The DynamoDB↔Postgres refusal stays as it is, and its hint names the component involved.
 */

type ExtensionParams = Record<string, unknown>;

const projectConfigWith = (extensions: Array<[unknown, ExtensionParams]>): IProjectConfigModel =>
    ({
        extensionsByType: (type: unknown) =>
            extensions.filter(([ext]) => ext === type).map(([, params]) => ({ params }))
    }) as unknown as IProjectConfigModel;

const AURORA: Array<[unknown, ExtensionParams]> = [[DatabaseSetup, { setupName: "pg" }]];
const SUPABASE: Array<[unknown, ExtensionParams]> = [
    [DatabaseSetup, { setupName: "pg" }],
    [
        ExternalPostgres,
        { storageFamily: "Supabase Postgres", component: "<Infra.Core.Supabase />", poolSize: 8 }
    ]
];
/* A Postgres provider that doesn't say which component adds it. */
const ACME: Array<[unknown, ExtensionParams]> = [
    [DatabaseSetup, { setupName: "pg" }],
    [ExternalPostgres, { storageFamily: "Acme Postgres", poolSize: 8 }]
];
const DDB: Array<[unknown, ExtensionParams]> = [[DatabaseSetup, { setupName: "ddb" }]];
const NO_STORAGE: Array<[unknown, ExtensionParams]> = [];
const DDB_OS: Array<[unknown, ExtensionParams]> = [
    [DatabaseSetup, { setupName: "ddb" }],
    [PulumiOpenSearch, { enabled: true }]
];

/* What a core stack output records about its default storage. */
const deployedWith = (extensions: Array<[unknown, ExtensionParams]>) =>
    DefaultStorage.fromProjectConfig(projectConfigWith(extensions)).toOutputs();

const warn = async (
    output: Record<string, unknown> | null,
    configured: Array<[unknown, ExtensionParams]>,
    env = "dev"
) => {
    const warnings: string[] = [];
    await new WarnOnDefaultStorageChangeImpl(
        { execute: async () => output } as unknown as CoreStackOutputService.Interface,
        {
            execute: async () => projectConfigWith(configured)
        } as unknown as GetProjectConfigService.Interface,
        { get: () => ({ env }) } as unknown as ProjectSdkParamsService.Interface,
        { execute: async () => ["prod"] } as unknown as GetProductionEnvironments.Interface,
        { warning: (line: string) => warnings.push(line) } as unknown as UiService.Interface
    ).execute();
    return warnings;
};

describe("a core deploy whose default storage changed", () => {
    it("records the default storage's database setup, family and component", () => {
        expect(deployedWith(AURORA)).toEqual({
            databaseSetup: "pg",
            defaultStorageFamily: "Aurora Postgres",
            defaultStorageComponent: "<Infra.Core.AuroraPostgres />"
        });
        expect(deployedWith(SUPABASE)).toEqual({
            databaseSetup: "pg",
            defaultStorageFamily: "Supabase Postgres",
            defaultStorageComponent: "<Infra.Core.Supabase />"
        });
        expect(deployedWith(DDB)).toEqual({
            databaseSetup: "ddb",
            defaultStorageFamily: "DynamoDB",
            defaultStorageComponent: undefined
        });
    });

    it("reads back the default storage a core output records", () => {
        const deployed = DefaultStorage.fromDeployedOutput(deployedWith(SUPABASE));
        const configured = DefaultStorage.fromProjectConfig(projectConfigWith(SUPABASE));

        expect(deployed?.hasSameFamilyAs(configured)).toBe(true);
        expect(deployed?.component).toBe("<Infra.Core.Supabase />");
        expect(deployed?.isPostgres()).toBe(true);
        expect(deployed?.isAurora()).toBe(false);
        expect(DefaultStorage.fromDeployedOutput(deployedWith(AURORA))?.isAurora()).toBe(true);
        expect(DefaultStorage.fromDeployedOutput(null)).toBeUndefined();
    });

    it("goes ahead with a warning naming both families, and that the Aurora cluster is deleted outside production", async () => {
        const [warning, ...rest] = await warn(deployedWith(AURORA), SUPABASE);

        expect(rest).toEqual([]);
        expect(warning).toContain("from Aurora Postgres to Supabase Postgres");
        expect(warning).toContain("No data is moved");
        expect(warning).toContain("deletes the core's Aurora cluster");
        expect(warning).toContain("no final snapshot");
    });

    it("says in production that the protected cluster makes the deploy fail until it's lifted", async () => {
        const [warning] = await warn(deployedWith(AURORA), SUPABASE, "prod");

        expect(warning).toContain("from Aurora Postgres to Supabase Postgres");
        expect(warning).toContain("stays protected");
        expect(warning).not.toContain("no final snapshot");
    });

    it("warns without the cluster note when no Aurora cluster was deployed", async () => {
        const [warning] = await warn(deployedWith(SUPABASE), AURORA);

        expect(warning).toContain("from Supabase Postgres to Aurora Postgres");
        expect(warning).not.toContain("Aurora cluster");
    });

    it("leaves the DynamoDB presets to the check that refuses a switch between them", async () => {
        await expect(warn(deployedWith(DDB), DDB_OS)).resolves.toEqual([]);
        await expect(warn(deployedWith(DDB_OS), DDB)).resolves.toEqual([]);
    });

    it("stays quiet on a first deploy and when nothing changed", async () => {
        await expect(warn(null, SUPABASE)).resolves.toEqual([]);
        await expect(warn(deployedWith(SUPABASE), SUPABASE)).resolves.toEqual([]);
        await expect(warn(deployedWith(AURORA), AURORA)).resolves.toEqual([]);
    });

    it("tells the family of a core deployed before it was recorded from its database setup", async () => {
        // An Aurora core has its cluster's writer host in the output.
        const olderAurora = {
            databaseSetup: "pg",
            pgWriterHost: "pg.cluster-abc.rds.amazonaws.com"
        };
        const [warning] = await warn(olderAurora, SUPABASE);
        expect(warning).toContain("from Aurora Postgres to Supabase Postgres");

        // A Postgres core without a cluster can't be told apart: no warning rather than a wrong one.
        await expect(warn({ databaseSetup: "pg" }, AURORA)).resolves.toEqual([]);
        await expect(warn({ databaseSetup: "ddb" }, DDB)).resolves.toEqual([]);
    });
});

describe("the DynamoDB↔Postgres refusal's hint", () => {
    /* GracefulError keeps the "what to change" text as its message. */
    const hint = async (
        output: Record<string, unknown>,
        configured: Array<[unknown, ExtensionParams]>
    ) => {
        try {
            await new EnsurePostgresSetupUnchangedImpl(
                { execute: async () => output } as unknown as CoreStackOutputService.Interface,
                {
                    execute: async () => projectConfigWith(configured)
                } as unknown as GetProjectConfigService.Interface
            ).execute();
        } catch (error) {
            return (error as Error).message;
        }
        throw new Error("Expected the check to refuse, and it passed.");
    };

    it("names the component the core was deployed with when the config drops Postgres", async () => {
        await expect(hint(deployedWith(SUPABASE), DDB)).resolves.toContain(
            "remove <Infra.Core.DynamoDb /> and add <Infra.Core.Supabase />"
        );
        await expect(hint(deployedWith(AURORA), DDB)).resolves.toContain(
            "remove <Infra.Core.DynamoDb /> and add <Infra.Core.AuroraPostgres />"
        );
    });

    it("names only that component when the config declares no storage at all", async () => {
        const supabase = await hint(deployedWith(SUPABASE), NO_STORAGE);

        expect(supabase).toContain("(add <Infra.Core.Supabase />)");
        expect(supabase).not.toContain("<Infra.Core.DynamoDb />");
    });

    it("names the component the config adds when it moves to Postgres", async () => {
        await expect(hint(deployedWith(DDB), SUPABASE)).resolves.toContain(
            "remove <Infra.Core.Supabase /> and add <Infra.Core.DynamoDb />"
        );
        await expect(hint(deployedWith(DDB), AURORA)).resolves.toContain(
            "remove <Infra.Core.AuroraPostgres /> and add <Infra.Core.DynamoDb />"
        );
    });

    it("names the family of a provider without a component, not Aurora", async () => {
        await expect(hint(deployedWith(ACME), DDB)).resolves.toContain(
            "remove <Infra.Core.DynamoDb /> and add Acme Postgres"
        );
        await expect(hint(deployedWith(DDB), ACME)).resolves.toContain(
            "remove Acme Postgres and add <Infra.Core.DynamoDb />"
        );
    });

    it("names Aurora when the deployed Postgres storage can't be told", async () => {
        await expect(hint({ databaseSetup: "pg" }, DDB)).resolves.toContain(
            "remove <Infra.Core.DynamoDb /> and add <Infra.Core.AuroraPostgres />"
        );
    });

    it("still refuses a switch between DynamoDB and Postgres", async () => {
        await expect(hint(deployedWith(SUPABASE), DDB_OS)).resolves.toContain(
            "can't switch between DynamoDB and Postgres"
        );
    });
});
