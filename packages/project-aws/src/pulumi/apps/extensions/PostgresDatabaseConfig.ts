import {
    AuroraPostgresCluster,
    POSTGRES_DEFAULT_POOL_SIZE
} from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import { ExternalPostgres } from "@webiny/project-extensions-aws/extensions/ExternalPostgres.js";
import { type IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { WEB_FUNCTION_RDS_CA_CERTS } from "~/extensions/Postgres/rdsCaBundle.js";
import { AuroraPostgresConfig } from "./AuroraPostgresConfig.js";
import { DefaultStorage } from "./DefaultStorage.js";
import { ExternalPostgresConfig } from "./ExternalPostgresConfig.js";

export type PostgresConfig = AuroraPostgresConfig | ExternalPostgresConfig;

/**
 * The Postgres main storage the API runs on, with its defaults filled in: the Aurora cluster
 * `<Infra.Core.AuroraPostgres />` renders (`AuroraPostgresConfig`), or a database the project
 * connects to but Webiny doesn't create (`ExternalPostgresConfig`).
 *
 * Both implement this class's shape (`implements`, not `extends`): this class creates them, so
 * extending it would make each file import the other.
 */
export abstract class PostgresDatabaseConfig {
    /** The web function's connection pool size. */
    public abstract readonly poolSize: number;

    /** Whether Webiny doesn't create the database: its provider's extension connects the API. */
    public abstract isExternal(): this is ExternalPostgresConfig;

    /** Whether the database is the Aurora cluster the core app creates. */
    public abstract usesCoreCluster(): this is AuroraPostgresConfig;

    /**
     * Env only the API's web function gets, on top of the `graphql` Lambda's (and over it).
     *
     * - `WEBINY_PG_POOL_MAX`: its pool size. One web function environment serves several requests
     *   at once, so it needs more than the 1 connection the plain Lambda functions keep.
     * - `NODE_EXTRA_CA_CERTS`: the RDS CA bundle shipped in its code, with the core's Aurora
     *   cluster. Its runtime has no `/var/runtime/ca-cert.pem`, the bundle the plain Lambda
     *   functions verify the database with.
     */
    public abstract toWebFunctionEnv(): Record<string, string>;

    /**
     * How many requests one web function environment serves at once, or `undefined` for the web
     * function's default (`WEB_FUNCTION_DEFAULT_CONCURRENCY`).
     */
    public abstract toWebFunctionConcurrency(): number | undefined;

    /**
     * The database the project's extensions render, or `undefined` when the project doesn't use
     * Postgres on AWS. `<Infra.Core.AuroraPostgres />` wins over an `ExternalPostgres`.
     */
    public static fromExtension(projectConfig: IProjectConfigModel): PostgresConfig | undefined {
        const [auroraExtension] = projectConfig.extensionsByType(AuroraPostgresCluster);
        if (auroraExtension) {
            return AuroraPostgresConfig.fromParams(auroraExtension.params || {});
        }

        const [externalExtension] = projectConfig.extensionsByType(ExternalPostgres);
        if (externalExtension) {
            return new ExternalPostgresConfig(externalExtension.params);
        }

        return undefined;
    }

    /**
     * The database the web function's pool and concurrency are sized for: the project's Postgres
     * main storage, or the tenant storage marked with `default`, as the main storage of its kind
     * would be. Only for that: a tenant storage's connection is in its entry, not in the env.
     */
    public static forWebFunction(projectConfig: IProjectConfigModel): PostgresConfig | undefined {
        const mainStorage = PostgresDatabaseConfig.fromExtension(projectConfig);
        if (mainStorage) {
            return mainStorage;
        }

        const defaultStorage = DefaultStorage.findInProjectConfig(projectConfig)?.tenantStorage;
        if (!defaultStorage) {
            return undefined;
        }
        if (defaultStorage.cluster) {
            return AuroraPostgresConfig.fromParams(defaultStorage.cluster);
        }
        return new ExternalPostgresConfig({
            storageFamily: defaultStorage.family,
            poolSize: defaultStorage.poolSize ?? POSTGRES_DEFAULT_POOL_SIZE
        });
    }

    /**
     * How many requests one web function environment serves at once for a project's default
     * database (`toWebFunctionConcurrency`); `undefined` without Postgres, for the web function's
     * default.
     */
    public static webFunctionConcurrency(
        postgres: PostgresDatabaseConfig | undefined
    ): number | undefined {
        return postgres?.toWebFunctionConcurrency();
    }

    /**
     * The web function's env (`toWebFunctionEnv`) for a project's default database, if any, and
     * its extra storages. Nothing without Postgres.
     *
     * Extra storages need the pool size of each Postgres storage: the default's, else the Aurora
     * default. `<Infra.Core.TenantStorage.AuroraPostgres>` storages also need the RDS CA bundle,
     * whatever the default database is (`auroraTenantStorages`, assumed with `tenantStorages`
     * unless it's `false`); an external storage's provider ships what its database is verified
     * with.
     */
    public static webFunctionEnv(
        postgres: PostgresDatabaseConfig | undefined,
        options: { tenantStorages?: boolean; auroraTenantStorages?: boolean } = {}
    ): Record<string, string> {
        if (options.tenantStorages !== true) {
            return postgres?.toWebFunctionEnv() ?? {};
        }
        return {
            WEBINY_PG_POOL_MAX: String(postgres?.poolSize ?? POSTGRES_DEFAULT_POOL_SIZE),
            ...postgres?.toWebFunctionEnv(),
            ...(options.auroraTenantStorages === false
                ? {}
                : { NODE_EXTRA_CA_CERTS: WEB_FUNCTION_RDS_CA_CERTS })
        };
    }
}
