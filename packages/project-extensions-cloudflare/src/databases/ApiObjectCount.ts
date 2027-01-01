import { GracefulError } from "@webiny/project";

/*
 * The names and numbers of `ObjectCount` and `ObjectPicker` in @webiny/api-composition-cloudflare.
 * Copies, because a dependency on that package would make a cycle. Its tests compare them.
 */
const COUNT_VARIABLE = "WEBINY_API_OBJECT_COUNT";
const DEFAULT_COUNT = 3;
const MAX_COUNT = 12;
const MEASURED_OBJECTS = 12;

// The setup Worker reads each tenant storage once, to check that root isn't on it.
const SETUP_CONNECTIONS_PER_TENANT_STORAGE = 1;

const TASK_OBJECTS = 1;
const VERSIONS_DURING_DEPLOY = 2;

export class ApiObjectCount {
    private constructor(readonly count: number) {}

    static fromEnv(env: Record<string, string | undefined>): ApiObjectCount {
        const configured = env[COUNT_VARIABLE];
        if (!configured) {
            return new ApiObjectCount(DEFAULT_COUNT);
        }
        const count = Number(configured);
        if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
            throw new GracefulError(
                `${COUNT_VARIABLE} must be a whole number from 1 to ${MAX_COUNT}: "${configured}".`
            );
        }
        return new ApiObjectCount(count);
    }

    // The most connections open to one storage at once: during a deploy, by old and new copies.
    getMaxConnections(poolSize: number): number {
        return (this.count + TASK_OBJECTS) * VERSIONS_DURING_DEPLOY * poolSize;
    }

    /*
     * What a deploy opens to the default storage on top of that: the setup Worker's own pool, and a
     * connection from each object it starts to find those nearest to the database.
     */
    getSetupConnections(poolSize: number): number {
        return poolSize + MEASURED_OBJECTS;
    }

    // What a deploy opens to each other storage. Its schema setup doesn't go through the pooler.
    getTenantStorageSetupConnections(): number {
        return SETUP_CONNECTIONS_PER_TENANT_STORAGE;
    }
}
