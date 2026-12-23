import { AuroraPostgresCluster } from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import { DynamoDb } from "@webiny/project-extensions-aws/extensions/DynamoDb.js";
import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/ExternalPostgres.js";
import { PulumiOpenSearch } from "@webiny/project-extensions-aws/extensions/PulumiOpenSearch.js";
import type { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import { DatabaseSetup } from "@webiny/project/extensions/index.js";
import { type IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";

/** What the core stack output records about the default storage (`DefaultStorage.toOutputs`). */
export type DefaultStorageOutputs = {
    databaseSetup: string;
    defaultStorageFamily: string;
    defaultStorageComponent: string | undefined;
};

/**
 * The deploy's default storage: the database setup it runs on (`ddb`, `ddb+os`, `pg`), its family
 * as a person reads it (e.g. `Aurora Postgres`), and the component a project config adds it with,
 * when it has one (e.g. `<Infra.Core.AuroraPostgres />`).
 */
export class DefaultStorage {
    /** The database setup `<Infra.Core.DynamoDb />` declares. */
    public static readonly DYNAMO_DB_SETUP = "ddb";

    /** The database setup of `<Infra.Core.DynamoDb />` next to `<Infra.Core.OpenSearch enabled />`. */
    public static readonly DYNAMO_DB_OPENSEARCH_SETUP = "ddb+os";

    /** How a project config declares DynamoDB as its main storage. */
    public static readonly DYNAMO_DB_COMPONENT = "<Infra.Core.DynamoDb />";

    /** How a project config adds OpenSearch to DynamoDB. */
    public static readonly OPENSEARCH_COMPONENT = "<Infra.Core.OpenSearch enabled />";

    /** The database setup every Postgres default storage uses. */
    public static readonly POSTGRES_SETUP = "pg";

    public static readonly AURORA_POSTGRES = "Aurora Postgres";

    /** How a project config adds the core's Aurora cluster. */
    public static readonly AURORA_POSTGRES_COMPONENT = "<Infra.Core.AuroraPostgres />";

    /** The family of each database setup Webiny ships. */
    public static readonly DEFAULT_FAMILIES: Readonly<Record<string, string>> = {
        ddb: "DynamoDB",
        "ddb+os": "DynamoDB + OpenSearch",
        pg: DefaultStorage.AURORA_POSTGRES
    };

    private constructor(
        public readonly databaseSetup: string,
        public readonly family: string,
        public readonly component: string | undefined
    ) {}

    /**
     * The default storage the config declares (`findInProjectConfig`). Throws when it declares none:
     * no storage is implied. The message names the lines to add, which on a deployed project depend
     * on the storage it was `deployed` with.
     */
    public static fromProjectConfig(
        projectConfig: IProjectConfigModel,
        deployed?: DefaultStorage
    ): DefaultStorage {
        const storage = DefaultStorage.findInProjectConfig(projectConfig);
        if (storage) {
            return storage;
        }
        throw GracefulError.from(
            new Error("Your project config declares no main storage."),
            [
                "Add %s to your %s config file.",
                "",
                "Every storage a project uses is declared there, DynamoDB included. %s and %s add to a main storage, and don't replace it."
            ].join("\n"),
            DefaultStorage.dynamoDbLinesToAdd(projectConfig, deployed),
            "webiny.config.tsx",
            "<Infra.Core.OpenSearch />",
            "<Infra.TenantStorage.*>"
        );
    }

    /**
     * The default storage the config declares, or `undefined` when it declares none: an external
     * Postgres database, with the name and component it gives itself (`ExternalPostgres`, which also
     * sets `pg`), or else its database setup (`DatabaseSetup`: `ddb` with `<Infra.Core.DynamoDb />`,
     * `pg` with `<Infra.Core.AuroraPostgres />`).
     *
     * `ddb+os` is worked out here, from `<Infra.Core.DynamoDb />` and
     * `<Infra.Core.OpenSearch enabled />`, so it doesn't depend on which of the two comes first.
     * OpenSearch alone is no storage.
     */
    public static findInProjectConfig(
        projectConfig: IProjectConfigModel
    ): DefaultStorage | undefined {
        const [databaseSetup] = projectConfig.extensionsByType(DatabaseSetup);
        if (!databaseSetup) {
            return undefined;
        }
        const { setupName } = databaseSetup.params;

        const externalPostgres = DefaultStorage.findExternalPostgres(projectConfig);
        if (externalPostgres) {
            return externalPostgres;
        }

        if (
            setupName === DefaultStorage.DYNAMO_DB_SETUP &&
            DefaultStorage.isOpenSearchEnabled(projectConfig)
        ) {
            return DefaultStorage.fromSetup(DefaultStorage.DYNAMO_DB_OPENSEARCH_SETUP);
        }
        return DefaultStorage.fromSetup(setupName);
    }

    /**
     * The Postgres main storage the config declares next to `<Infra.Core.DynamoDb />`, or `undefined`
     * when it doesn't declare both. A project runs on one main storage, so the two can't be deployed
     * together. Tenant storages don't count: they go next to any main storage.
     */
    public static findPostgresNextToDynamoDb(
        projectConfig: IProjectConfigModel
    ): DefaultStorage | undefined {
        if (!projectConfig.extensionsByType(DynamoDb).length) {
            return undefined;
        }
        if (projectConfig.extensionsByType(AuroraPostgresCluster).length) {
            return DefaultStorage.fromSetup(DefaultStorage.POSTGRES_SETUP);
        }
        return DefaultStorage.findExternalPostgres(projectConfig);
    }

    /**
     * The default storage a core was deployed with: its `defaultStorageFamily` and
     * `defaultStorageComponent` outputs, or, on a core deployed before those outputs existed, what
     * its database setup tells (`pg` with the core's own cluster is Aurora). `undefined` on a first
     * deploy, or when it can't tell (a Postgres core without a cluster of its own).
     */
    public static fromDeployedOutput(
        output: CoreStackOutputService.Output | null
    ): DefaultStorage | undefined {
        const setupName = output?.databaseSetup;
        if (!output || !setupName) {
            return undefined;
        }
        if (typeof output.defaultStorageFamily === "string") {
            return new DefaultStorage(
                setupName,
                output.defaultStorageFamily,
                output.defaultStorageComponent ?? undefined
            );
        }
        if (setupName === DefaultStorage.POSTGRES_SETUP && !output.pgWriterHost) {
            return undefined;
        }
        if (!DefaultStorage.DEFAULT_FAMILIES[setupName]) {
            return undefined;
        }
        return DefaultStorage.fromSetup(setupName);
    }

    /**
     * What a hint calls the Postgres `storage` (`nameInHint`), or the core's Aurora cluster when the
     * storage can't be told (a core deployed before it was recorded: before then, Webiny's only
     * Postgres default storage was Aurora).
     */
    public static postgresComponentOf(storage: DefaultStorage | undefined): string {
        return storage?.nameInHint() ?? DefaultStorage.AURORA_POSTGRES_COMPONENT;
    }

    /**
     * The lines a config that doesn't declare DynamoDB adds to run on it: with OpenSearch too, when
     * the project was `deployed` with both and its config doesn't enable OpenSearch any more.
     */
    public static dynamoDbLinesToAdd(
        projectConfig: IProjectConfigModel,
        deployed: DefaultStorage | undefined
    ): string {
        const lines = [DefaultStorage.DYNAMO_DB_COMPONENT];
        if (deployed?.hasOpenSearch() && !DefaultStorage.isOpenSearchEnabled(projectConfig)) {
            lines.push(DefaultStorage.OPENSEARCH_COMPONENT);
        }
        return lines.join(" and ");
    }

    private static isOpenSearchEnabled(projectConfig: IProjectConfigModel): boolean {
        const [openSearch] = projectConfig.extensionsByType(PulumiOpenSearch);
        return Boolean(openSearch?.params.enabled);
    }

    private static findExternalPostgres(
        projectConfig: IProjectConfigModel
    ): DefaultStorage | undefined {
        const [externalPostgres] = projectConfig.extensionsByType(ExternalPostgres);
        if (!externalPostgres) {
            return undefined;
        }
        const { storageFamily, component } = externalPostgres.params;
        return new DefaultStorage(DefaultStorage.POSTGRES_SETUP, storageFamily, component);
    }

    private static fromSetup(setupName: string): DefaultStorage {
        return new DefaultStorage(
            setupName,
            DefaultStorage.DEFAULT_FAMILIES[setupName] ?? setupName,
            setupName === DefaultStorage.POSTGRES_SETUP
                ? DefaultStorage.AURORA_POSTGRES_COMPONENT
                : undefined
        );
    }

    public isPostgres(): boolean {
        return this.databaseSetup === DefaultStorage.POSTGRES_SETUP;
    }

    /** Whether it's one of the two DynamoDB presets: DynamoDB alone, or with OpenSearch. */
    public isDynamoDb(): boolean {
        return this.databaseSetup === DefaultStorage.DYNAMO_DB_SETUP || this.hasOpenSearch();
    }

    /** Whether it's the DynamoDB preset with OpenSearch. */
    public hasOpenSearch(): boolean {
        return this.databaseSetup === DefaultStorage.DYNAMO_DB_OPENSEARCH_SETUP;
    }

    public isAurora(): boolean {
        return this.family === DefaultStorage.AURORA_POSTGRES;
    }

    /** What a hint calls this storage: the component a config adds it with, or its family without one. */
    public nameInHint(): string {
        return this.component ?? this.family;
    }

    public hasSameSetupAs(other: DefaultStorage): boolean {
        return this.databaseSetup === other.databaseSetup;
    }

    public hasSameFamilyAs(other: DefaultStorage): boolean {
        return this.family === other.family;
    }

    /** What the core stack output records, for the next core deploy to compare with the config. */
    public toOutputs(): DefaultStorageOutputs {
        return {
            databaseSetup: this.databaseSetup,
            defaultStorageFamily: this.family,
            defaultStorageComponent: this.component
        };
    }
}
