import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/ExternalPostgres.js";
import type { ExternalPostgresParams } from "@webiny/project-extensions-aws/extensions/ExternalPostgres.js";
import { PulumiOpenSearch } from "@webiny/project-extensions-aws/extensions/PulumiOpenSearch.js";
import type { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
import { GracefulError } from "@webiny/project";
import { DatabaseSetup } from "@webiny/project/extensions/index.js";
import { type IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import type { TenantStorageOutput } from "~/pulumi/apps/common/CoreOutput.js";
import { getBgDeploymentsConfigFromExtension } from "./getBgDeploymentsConfigFromExtension.js";
import { getOsConfigFromExtension } from "./getOsConfigFromExtension.js";
import { getDeclaredTenantStorages } from "./getTenantStoragesFromExtension.js";
import { AURORA_POSTGRES_FAMILY } from "./storageFamilies.js";
import { TenantStorage } from "./TenantStorage.js";

/** What the core stack output records about the default storage (`DefaultStorage.toOutputs`). */
export type DefaultStorageOutputs = {
    databaseSetup: string;
    defaultStorageFamily: string;
    defaultStorageComponent: string | undefined;
};

/**
 * The deploy's default storage: the project's main storage, or the tenant storage marked with
 * `default`. The database setup it runs on (`ddb`, `ddb+os`, `pg`), its family as a person reads it
 * (e.g. `Aurora Postgres`), and the component a project config adds it with, when it has one (e.g.
 * `<Infra.Core.AuroraPostgres />`).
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

    public static readonly AURORA_POSTGRES = AURORA_POSTGRES_FAMILY;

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
        public readonly component: string | undefined,
        /** The tenant storage marked with `default`. `undefined`: it's a main storage. */
        public readonly tenantStorage: TenantStorage | undefined = undefined
    ) {}

    /**
     * The default storage the config declares (`findInProjectConfig`). Throws when it declares none:
     * no storage is implied. The message names the lines to add, which on a deployed project depend
     * on the storage it was `deployed` with. The API's build can't know that one, and runs before the
     * deploy's checks, so without it the message covers a new and a deployed project.
     */
    public static fromProjectConfig(
        projectConfig: IProjectConfigModel,
        deployed?: DefaultStorage
    ): DefaultStorage {
        const storage = DefaultStorage.findInProjectConfig(projectConfig);
        if (storage) {
            return storage;
        }
        let explanation =
            "Every storage a project uses is declared there, DynamoDB included. %s and %s add to a main storage, and don't replace it.";
        if (!deployed) {
            explanation =
                "Every storage a project uses is declared there, DynamoDB included. %s adds to a main storage, and doesn't replace it. A new project can run on tenant storages alone: mark one %s with `default`. If the project is already deployed, put the default storage it was deployed with back instead.";
        }
        throw GracefulError.from(
            new Error("Your project config declares no main storage."),
            ["Add %s to your %s config file.", "", explanation].join("\n"),
            DefaultStorage.dynamoDbLinesToAdd(projectConfig, deployed),
            "webiny.config.tsx",
            "<Infra.Core.OpenSearch />",
            "<Infra.Core.TenantStorage.*>"
        );
    }

    /** Whether the config's default storage is a Postgres one, a tenant storage's included. */
    public static isPostgresIn(projectConfig: IProjectConfigModel): boolean {
        return DefaultStorage.findInProjectConfig(projectConfig)?.isPostgres() ?? false;
    }

    /**
     * The default storage the config declares, or `undefined` when it declares none: an external
     * Postgres database, with the name and component it gives itself (`ExternalPostgres`, which also
     * sets `pg`), or else its database setup (`DatabaseSetup`: `ddb` with `<Infra.Core.DynamoDb />`,
     * `pg` with `<Infra.Core.AuroraPostgres />`), or, without a main storage, the tenant storage
     * marked with `default`.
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
            const tenantStorages = getDeclaredTenantStorages(projectConfig);
            return DefaultStorage.fromTenantStorages(tenantStorages);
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

    /** The default storage an `ExternalPostgres` declares, with the name and component it gives itself. */
    public static fromExternalPostgres({
        storageFamily,
        component
    }: Pick<ExternalPostgresParams, "storageFamily" | "component">): DefaultStorage {
        return new DefaultStorage(DefaultStorage.POSTGRES_SETUP, storageFamily, component);
    }

    /**
     * The default storage a core was deployed with: the one its `storages` output marks with
     * `default`, else its `defaultStorageFamily` and `defaultStorageComponent` outputs, or, on a
     * core deployed before those outputs existed, what its database setup tells (`pg` with the
     * core's own cluster is Aurora). `undefined` on a first deploy, or when it can't tell (a
     * Postgres core without a cluster of its own).
     */
    public static fromDeployedOutput(
        output: CoreStackOutputService.Output | null
    ): DefaultStorage | undefined {
        const setupName = output?.databaseSetup;
        if (!output || !setupName) {
            return undefined;
        }
        const storages: TenantStorageOutput[] = output.storages ?? [];
        const tenantStorages = storages.map(storage => TenantStorage.fromDeployed(storage));
        const defaultTenantStorage = DefaultStorage.fromTenantStorages(tenantStorages);
        if (defaultTenantStorage) {
            return defaultTenantStorage;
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
        return DefaultStorage.fromExternalPostgres(externalPostgres.params);
    }

    private static fromTenantStorages(tenantStorages: TenantStorage[]): DefaultStorage | undefined {
        const storage = tenantStorages.find(({ isDefault }) => isDefault);
        if (!storage) {
            return undefined;
        }
        const { family, component } = storage;
        return new DefaultStorage(DefaultStorage.POSTGRES_SETUP, family, component, storage);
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

    /**
     * Whether it runs on an Aurora cluster the core app creates. Told by its component, as an
     * external Postgres main storage names its family itself.
     */
    public usesCoreCluster(): boolean {
        if (this.tenantStorage) {
            return this.tenantStorage.ownsCluster();
        }
        return this.component === DefaultStorage.AURORA_POSTGRES_COMPONENT;
    }

    /** What a hint calls this storage: the component a config adds it with, or its family without one. */
    public nameInHint(): string {
        return this.component ?? this.family;
    }

    /** The lines a config declares this storage with, or its family without a component. */
    public toConfigLines(): string {
        if (this.hasOpenSearch()) {
            return `${DefaultStorage.DYNAMO_DB_COMPONENT} and ${DefaultStorage.OPENSEARCH_COMPONENT}`;
        }
        if (this.isDynamoDb()) {
            return DefaultStorage.DYNAMO_DB_COMPONENT;
        }
        return this.nameInHint();
    }

    /** What a sentence calls it: a tenant storage by its id, a main one as a hint does. */
    public describe(): string {
        if (this.tenantStorage) {
            return `tenant storage "${this.tenantStorage.id}" (${this.family})`;
        }
        return this.nameInHint();
    }

    /**
     * Refuses OpenSearch, and blue-green deployments (which bring the Sync System), next to a
     * Postgres default storage: both only work with DynamoDB.
     */
    public assertNoDynamoDbOnlySettings(projectConfig: IProjectConfigModel): void {
        if (!this.isPostgres()) {
            return;
        }

        if (getOsConfigFromExtension(projectConfig)) {
            throw GracefulError.from(
                new Error("Cannot deploy Postgres with OpenSearch enabled."),
                [
                    "OpenSearch only works with the DynamoDB database setup.",
                    "",
                    "Remove %s, or remove %s, from your %s config file."
                ].join("\n"),
                DefaultStorage.OPENSEARCH_COMPONENT,
                this.describeRemoval(),
                "webiny.config.tsx"
            );
        }

        const bgDeploymentsConfig = getBgDeploymentsConfigFromExtension(projectConfig);
        if (bgDeploymentsConfig && bgDeploymentsConfig.enabled) {
            throw GracefulError.from(
                new Error("Cannot deploy Postgres with blue-green deployments."),
                [
                    "Blue-green deployments and the Sync System only work with the DynamoDB database setup.",
                    "",
                    "Remove %s, or remove %s, from your %s config file."
                ].join("\n"),
                "<Infra.BlueGreenDeployments enabled />",
                this.describeRemoval(),
                "webiny.config.tsx"
            );
        }
    }

    public hasSameSetupAs(other: DefaultStorage): boolean {
        return this.databaseSetup === other.databaseSetup;
    }

    public hasSameFamilyAs(other: DefaultStorage): boolean {
        return this.family === other.family;
    }

    /** What the core stack output records, for the next core or API deploy to compare with the config. */
    public toOutputs(): DefaultStorageOutputs {
        return {
            databaseSetup: this.databaseSetup,
            defaultStorageFamily: this.family,
            defaultStorageComponent: this.component
        };
    }

    /** What a config removes so this isn't its default storage: a tenant storage only its `default`. */
    private describeRemoval(): string {
        if (this.tenantStorage) {
            return `\`default\` from tenant storage "${this.tenantStorage.id}"`;
        }
        return this.nameInHint();
    }
}
