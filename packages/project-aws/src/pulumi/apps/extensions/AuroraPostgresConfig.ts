import {
    POSTGRES_DEFAULT_MAX_CAPACITY,
    POSTGRES_DEFAULT_MIN_CAPACITY,
    POSTGRES_DEFAULT_POOL_SIZE,
    POSTGRES_DEFAULT_READERS
} from "@webiny/project-extensions-aws/extensions/AuroraPostgresCluster.js";
import { WEB_FUNCTION_RDS_CA_CERTS } from "~/extensions/Postgres/rdsCaBundle.js";
import type { PostgresDatabaseConfig } from "./PostgresDatabaseConfig.js";
import type { ExternalPostgresConfig } from "./ExternalPostgresConfig.js";

interface AuroraPostgresParams {
    minCapacity?: number;
    maxCapacity?: number;
    readers?: number;
    poolSize?: number;
    rdsProxy?: boolean;
}

/** The Aurora cluster `<Infra.Core.AuroraPostgres />` renders, which the core app creates. */
export class AuroraPostgresConfig implements PostgresDatabaseConfig {
    private constructor(
        public readonly minCapacity: number,
        public readonly maxCapacity: number,
        public readonly readers: number,
        public readonly poolSize: number,
        /** Whether an RDS Proxy sits in front of the database. */
        public readonly rdsProxy: boolean
    ) {}

    public static fromParams(params: AuroraPostgresParams): AuroraPostgresConfig {
        return new AuroraPostgresConfig(
            params.minCapacity ?? POSTGRES_DEFAULT_MIN_CAPACITY,
            params.maxCapacity ?? POSTGRES_DEFAULT_MAX_CAPACITY,
            params.readers ?? POSTGRES_DEFAULT_READERS,
            params.poolSize ?? POSTGRES_DEFAULT_POOL_SIZE,
            params.rdsProxy === true
        );
    }

    public isExternal(): this is ExternalPostgresConfig {
        return false;
    }

    public usesCoreCluster(): this is AuroraPostgresConfig {
        return true;
    }

    public toWebFunctionEnv(): Record<string, string> {
        return {
            WEBINY_PG_POOL_MAX: String(this.poolSize),
            NODE_EXTRA_CA_CERTS: WEB_FUNCTION_RDS_CA_CERTS
        };
    }

    /*
     * The web function's default (16), whatever the pool size: the RDS Proxy, or the cluster's own
     * connection limit, takes the requests' connections.
     */
    public toWebFunctionConcurrency(): number | undefined {
        return undefined;
    }
}
