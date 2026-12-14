import {
    AuroraPostgresCluster,
    POSTGRES_DEFAULT_MAX_CAPACITY,
    POSTGRES_DEFAULT_MIN_CAPACITY,
    POSTGRES_DEFAULT_POOL_SIZE,
    POSTGRES_DEFAULT_READERS
} from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import { SupabaseDatabase } from "@webiny/project-extensions-aws/extensions/Supabase.js";
import { type IProjectConfigModel } from "@webiny/project/abstractions/models/index.js";
import { SupabaseDatabaseConfig } from "./SupabaseDatabaseConfig.js";

export { SupabaseDatabaseConfig };

/** The Aurora cluster `<Infra.AuroraPostgres />` renders. */
export interface AuroraPostgresExtensionConfig {
    minCapacity: number;
    maxCapacity: number;
    readers: number;
    /** The web function's connection pool size. */
    poolSize: number;
    /** Whether an RDS Proxy sits in front of the database. */
    rdsProxy: boolean;
}

export type PostgresExtensionConfig = AuroraPostgresExtensionConfig | SupabaseDatabaseConfig;

/**
 * The settings of the Postgres database the API runs on, with their defaults filled in, or
 * `undefined` when the project doesn't use Postgres on AWS: the Aurora cluster
 * `<Infra.AuroraPostgres />` renders, or the Supabase database `<Infra.Supabase />` renders (a
 * `SupabaseDatabaseConfig`). Code that needs the Aurora cluster checks
 * `instanceof SupabaseDatabaseConfig`.
 */
export const getPostgresConfigFromExtension = (
    projectConfig: IProjectConfigModel
): PostgresExtensionConfig | undefined => {
    const [postgresExtension] = projectConfig.extensionsByType(AuroraPostgresCluster);
    if (postgresExtension) {
        const params = postgresExtension.params || {};
        return {
            minCapacity: params.minCapacity ?? POSTGRES_DEFAULT_MIN_CAPACITY,
            maxCapacity: params.maxCapacity ?? POSTGRES_DEFAULT_MAX_CAPACITY,
            readers: params.readers ?? POSTGRES_DEFAULT_READERS,
            poolSize: params.poolSize ?? POSTGRES_DEFAULT_POOL_SIZE,
            rdsProxy: params.rdsProxy === true
        };
    }

    const [supabaseExtension] = projectConfig.extensionsByType(SupabaseDatabase);
    if (supabaseExtension) {
        return SupabaseDatabaseConfig.fromExtension(supabaseExtension.params);
    }

    return undefined;
};
