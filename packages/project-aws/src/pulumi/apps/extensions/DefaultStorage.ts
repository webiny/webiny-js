import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/ExternalPostgres.js";
import type { CoreStackOutputService } from "@webiny/project-extensions-aws/abstractions/index.js";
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
 * when it has one (e.g. `<Infra.AuroraPostgres />`).
 */
export class DefaultStorage {
    /** The database setup when the config renders no `DatabaseSetup`. */
    public static readonly DEFAULT_SETUP = "ddb";

    /** The database setup every Postgres default storage uses. */
    public static readonly POSTGRES_SETUP = "pg";

    public static readonly AURORA_POSTGRES = "Aurora Postgres";

    /** How a project config adds the core's Aurora cluster. */
    public static readonly AURORA_POSTGRES_COMPONENT = "<Infra.AuroraPostgres />";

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
     * The default storage the config picks: an external Postgres database, with the name and
     * component it gives itself (`ExternalPostgres`, which also sets `pg`), or else its database
     * setup (`DatabaseSetup`: `ddb`, `ddb+os` with `<Infra.OpenSearch enabled />`, `pg` with
     * `<Infra.AuroraPostgres />`).
     */
    public static fromProjectConfig(projectConfig: IProjectConfigModel): DefaultStorage {
        const [databaseSetup] = projectConfig.extensionsByType(DatabaseSetup);
        const setupName = databaseSetup?.params.setupName ?? DefaultStorage.DEFAULT_SETUP;

        const [externalPostgres] = projectConfig.extensionsByType(ExternalPostgres);
        if (externalPostgres) {
            return new DefaultStorage(
                setupName,
                externalPostgres.params.storageFamily,
                externalPostgres.params.component
            );
        }
        return DefaultStorage.fromSetup(setupName);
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
     * The Postgres component to name in a hint about `storage`: its own, or the core's Aurora
     * cluster when it has none or can't be told (a core deployed before its component was
     * recorded: before then, Webiny's only Postgres default storage was Aurora).
     */
    public static postgresComponentOf(storage: DefaultStorage | undefined): string {
        return storage?.component ?? DefaultStorage.AURORA_POSTGRES_COMPONENT;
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

    public isAurora(): boolean {
        return this.family === DefaultStorage.AURORA_POSTGRES;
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
