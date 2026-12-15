import type { PostgresDatabaseConfig } from "./PostgresDatabaseConfig.js";
import type { AuroraPostgresConfig } from "./AuroraPostgresConfig.js";

/**
 * A Postgres database the project connects to but Webiny doesn't create (`ExternalPostgres`, which
 * a Postgres provider's extension renders): no cluster in the core app, and no database env from
 * it. The provider's extension gives the API's functions their connection.
 */
export class ExternalPostgresConfig implements PostgresDatabaseConfig {
    /** How the deploy names the default storage. */
    public readonly storageFamily: string;
    public readonly poolSize: number;

    public constructor(params: { storageFamily: string; poolSize: number }) {
        this.storageFamily = params.storageFamily;
        this.poolSize = params.poolSize;
    }

    public isExternal(): this is ExternalPostgresConfig {
        return true;
    }

    public usesCoreCluster(): this is AuroraPostgresConfig {
        return false;
    }

    /**
     * Only the pool size. The database isn't on Amazon RDS: its provider's extension gives every
     * function what it verifies that database with, per connection.
     */
    public toWebFunctionEnv(): Record<string, string> {
        return { WEBINY_PG_POOL_MAX: String(this.poolSize) };
    }

    /**
     * The pool size: an environment takes no more requests than it has connections, so none waits
     * for one. An external database usually sits behind a connection pooler with a client limit
     * (Supabase's is 200), so its pool stays small.
     */
    public toWebFunctionConcurrency(): number {
        return this.poolSize;
    }
}
