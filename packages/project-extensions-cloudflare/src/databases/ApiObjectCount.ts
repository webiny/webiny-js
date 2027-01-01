const COUNT_VARIABLE = "WEBINY_API_OBJECT_COUNT";
const DEFAULT_COUNT = 3;
const MAX_COUNT = 12;

// The setup Worker reads each tenant storage once, to check that root isn't on it.
const SETUP_CONNECTIONS_PER_TENANT_STORAGE = 1;

const TASK_OBJECTS = 1;
const VERSIONS_DURING_DEPLOY = 2;

/*
 * How many objects the API runs on, and the connections they open. The setup Worker uses it too, so
 * this file is part of a Worker's bundle: it can't import the project SDK.
 */
export class ApiObjectCount {
    // The most objects the setup Worker starts to find those nearest to the database.
    static readonly maxStarted = 12;

    private constructor(readonly count: number) {}

    static fromEnv(env: Record<string, string | undefined>): ApiObjectCount {
        const configured = env[COUNT_VARIABLE];
        if (!configured) {
            return new ApiObjectCount(DEFAULT_COUNT);
        }
        const count = Number(configured);
        if (!Number.isInteger(count) || count < 1 || count > MAX_COUNT) {
            throw new Error(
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
        return poolSize + ApiObjectCount.maxStarted;
    }

    // What a deploy opens to each other storage. Its schema setup doesn't go through the pooler.
    getTenantStorageSetupConnections(): number {
        return SETUP_CONNECTIONS_PER_TENANT_STORAGE;
    }
}
