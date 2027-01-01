import { z } from "zod";
import { cloudflareDatabaseSchema } from "~/extensions/cloudflareDatabaseSchema.js";

const paramsSchema = z.object(cloudflareDatabaseSchema);

export type CloudflareDatabaseParams = z.infer<typeof paramsSchema>;

// One database, and the `WEBINY_PG_*` settings @webiny/api-storage-pg connects to it with.
export class CloudflareDatabase {
    private constructor(
        private readonly params: CloudflareDatabaseParams,
        readonly poolSize: number
    ) {}

    static create(params: CloudflareDatabaseParams): CloudflareDatabase {
        return new CloudflareDatabase(params, params.poolSize);
    }

    withPoolSize(poolSize: number): CloudflareDatabase {
        return new CloudflareDatabase(this.params, poolSize);
    }

    get component(): string {
        return this.params.component;
    }

    get family(): string {
        return this.params.family;
    }

    get region(): string | undefined {
        return this.params.region;
    }

    get pooler(): CloudflareDatabaseParams["pooler"] {
        return this.params.pooler;
    }

    getVariables(): Record<string, string> {
        const { host, database, schema, api } = this.params;
        return {
            WEBINY_PG_HOST: host,
            WEBINY_PG_PORT: String(api.port),
            WEBINY_PG_USER: api.user,
            WEBINY_PG_DATABASE: database,
            WEBINY_PG_SCHEMA: schema,
            WEBINY_PG_SSL: "true",
            WEBINY_PG_POOL_MAX: String(this.poolSize)
        };
    }

    getSecrets(): Record<string, string> {
        return { WEBINY_PG_PASSWORD: this.params.api.password };
    }

    getSetupVariables(): Record<string, string> {
        const { setup } = this.params;
        return {
            WEBINY_PG_SETUP_PORT: String(setup.port),
            WEBINY_PG_SETUP_USER: setup.user
        };
    }

    getSetupSecrets(): Record<string, string> {
        return { WEBINY_PG_SETUP_PASSWORD: this.params.setup.password };
    }
}
