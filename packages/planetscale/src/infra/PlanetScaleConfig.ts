import type * as pulumi from "@pulumi/pulumi";
import {
    PLANETSCALE_DEFAULT_APP_ROLE,
    PLANETSCALE_DEFAULT_DATABASE,
    PLANETSCALE_DEFAULT_MIGRATOR_ROLE,
    PLANETSCALE_DEFAULT_POOL_SIZE,
    PLANETSCALE_DEFAULT_SCHEMA,
    PLANETSCALE_DIRECT_PORT,
    PLANETSCALE_EXTENSION_TYPE,
    PLANETSCALE_PGBOUNCER_PORT,
    PLANETSCALE_TENANT_STORAGE_EXTENSION_TYPE,
    type PlanetScaleParams,
    type TenantStoragePlanetScaleParams
} from "~/params.js";
import type { IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import type { TenantStorageEntry } from "@webiny/project-aws/pulumi/apps/api/ApiTenantStorages.js";

/**
 * A PlanetScale Postgres branch Webiny runs on (the default storage's, `<Infra.PlanetScale />`, or
 * an extra storage's, `<Infra.TenantStorage.PlanetScale>`), with its defaults filled in, and how the
 * API functions connect to it. The two passwords only go into the Secrets Manager secrets the api
 * app creates (`createPlanetScaleSecrets`); the functions get the secrets' ARNs.
 */
export class PlanetScaleConfig {
    private constructor(
        public readonly host: string,
        public readonly branchId: string,
        public readonly database: string,
        /** The schema its tables live in, which every connection sends as its `search_path`. */
        public readonly schema: string,
        public readonly appRole: string,
        public readonly appPassword: string,
        public readonly migratorRole: string,
        public readonly migratorPassword: string,
        /** The web function's connection pool size. */
        public readonly poolSize: number
    ) {}

    /** The project's `<Infra.PlanetScale />`, or `undefined` when it has none. */
    static fromProjectConfig(projectConfig: IProjectConfigModel): PlanetScaleConfig | undefined {
        const [extension] = projectConfig.extensionsByType(PLANETSCALE_EXTENSION_TYPE);
        if (!extension) {
            return undefined;
        }
        return PlanetScaleConfig.fromParams(extension.params as PlanetScaleParams);
    }

    static fromParams(
        params: Omit<PlanetScaleParams, "poolSize"> & { poolSize?: number }
    ): PlanetScaleConfig {
        return new PlanetScaleConfig(
            params.host,
            params.branchId,
            params.database ?? PLANETSCALE_DEFAULT_DATABASE,
            params.schema ?? PLANETSCALE_DEFAULT_SCHEMA,
            params.appRole ?? PLANETSCALE_DEFAULT_APP_ROLE,
            params.appPassword,
            params.migratorRole ?? PLANETSCALE_DEFAULT_MIGRATOR_ROLE,
            params.migratorPassword,
            params.poolSize ?? PLANETSCALE_DEFAULT_POOL_SIZE
        );
    }

    /** The `<role>.<branch id>` user the shared host routes a login by, on both ports. */
    branchUser(role: string): string {
        return `${role}.${this.branchId}`;
    }

    /**
     * The env an API function connects with: the branch's PgBouncer (6432) as
     * `<appRole>.<branch id>`, in the configured schema, over TLS verified against Node.js's own
     * roots. PlanetScale's certificates are Let's Encrypt's, which Node.js trusts, so there is no CA
     * to ship. No password: the functions read it from the app role's secret. No writer host: the
     * schema setup gets its own settings (`toSchemaSetupEnv`).
     */
    toLambdaEnv(appSecretArn: pulumi.Input<string>): Record<string, pulumi.Input<string>> {
        return {
            WEBINY_PG_HOST: this.host,
            WEBINY_PG_PORT: String(PLANETSCALE_PGBOUNCER_PORT),
            WEBINY_PG_DATABASE: this.database,
            WEBINY_PG_USER: this.branchUser(this.appRole),
            WEBINY_PG_SECRET_ARN: appSecretArn,
            WEBINY_PG_SSL: "true",
            WEBINY_PG_SCHEMA: this.schema
        };
    }

    /**
     * The settings the schema setup connects with on top of the API's: the database directly
     * (5432), which keeps one session for the whole setup, as PgBouncer in transaction mode doesn't,
     * as `<migratorRole>.<branch id>`, the role that owns the schema, with the migrator's secret.
     * Because that isn't the API's user, the setup leaves the roles' settings alone. The default
     * storage's go into the schema-setup function's env only; an extra storage's into its entry
     * (`PlanetScaleTenantStorage.toEntry`).
     */
    toSchemaSetupEnv(
        migratorSecretArn: pulumi.Input<string>
    ): Record<string, pulumi.Input<string>> {
        return {
            WEBINY_PG_SETUP_PORT: String(PLANETSCALE_DIRECT_PORT),
            WEBINY_PG_SETUP_USER: this.branchUser(this.migratorRole),
            WEBINY_PG_SETUP_SECRET_ARN: migratorSecretArn
        };
    }

    /**
     * What a standalone server needs on top of `<Infra.Postgres>`'s connection (PgBouncer as the app
     * role, `PlanetScaleStandalone`): the schema every connection sends as its `search_path`, the
     * server's pool, and the schema setup's own connection, which the server runs at start: the
     * database directly (5432) as `<migratorRole>.<branch id>`, with its password, as there are no
     * secrets to read it from. The setup keeps the storage's host, database and TLS.
     */
    toStandaloneEnv(): Record<string, string> {
        return {
            WEBINY_PG_SCHEMA: this.schema,
            WEBINY_PG_POOL_MAX: String(this.poolSize),
            WEBINY_PG_SETUP_PORT: String(PLANETSCALE_DIRECT_PORT),
            WEBINY_PG_SETUP_USER: this.branchUser(this.migratorRole),
            WEBINY_PG_SETUP_PASSWORD: this.migratorPassword
        };
    }
}

/**
 * One `<Infra.TenantStorage.PlanetScale>`: an extra storage tenants can be placed on, in a
 * PlanetScale branch of its own, or another schema of a branch another storage uses.
 */
export class PlanetScaleTenantStorage {
    private constructor(
        public readonly id: string,
        public readonly label: string,
        public readonly retired: boolean,
        public readonly database: PlanetScaleConfig
    ) {}

    /** Every `<Infra.TenantStorage.PlanetScale>` in the config, in the order it declares them. */
    static allFromProjectConfig(projectConfig: IProjectConfigModel): PlanetScaleTenantStorage[] {
        return projectConfig
            .extensionsByType(PLANETSCALE_TENANT_STORAGE_EXTENSION_TYPE)
            .map(extension =>
                PlanetScaleTenantStorage.fromParams(
                    extension.params as TenantStoragePlanetScaleParams
                )
            );
    }

    static fromParams(params: TenantStoragePlanetScaleParams): PlanetScaleTenantStorage {
        return new PlanetScaleTenantStorage(
            params.id,
            params.label,
            params.retired === true,
            PlanetScaleConfig.fromParams(params)
        );
    }

    /**
     * The most bytes the storage's entry (`toEntry`) takes in `WEBINY_TENANT_STORAGES`, with the two
     * secrets' ARNs as long as AWS makes them: the deploy budgets the API functions' 4 KB of env with
     * it before it creates anything.
     */
    estimateEntrySize(): number {
        const arn = (role: string) =>
            `arn:aws:secretsmanager:xx-xxxxxxxxx-1:xxxxxxxxxxxx:secret:xxxxxxxx-storage-${this.id}-planetscale-${role}-pg-xxxxxx`;
        return Buffer.byteLength(JSON.stringify(this.toEntry(arn("app"), arn("migrator"))), "utf8");
    }

    /**
     * The storage's entry in the API functions' `WEBINY_TENANT_STORAGES`: the API's connection, as
     * the default storage's (`toLambdaEnv`), and the schema setup's (`toSchemaSetupEnv`), which only
     * the schema setup's role can read the password of. No pool size: every function gives each
     * storage its own (the web function the default storage's, the plain functions 1).
     */
    toEntry(
        appSecretArn: pulumi.Input<string>,
        migratorSecretArn: pulumi.Input<string>
    ): TenantStorageEntry {
        return {
            id: this.id,
            label: this.label,
            retired: this.retired,
            type: "postgres",
            connection: {
                ...this.database.toLambdaEnv(appSecretArn),
                ...this.database.toSchemaSetupEnv(migratorSecretArn)
            }
        };
    }
}
