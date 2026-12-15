import type { Knex } from "knex";
import type { PgSchema } from "@webiny/api-storage-pg";
import { ApiRequestRegistration } from "@webiny/api-composition-core";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { SqlSchemaSetupRunner, SqlServiceManifestWriter, TableManager } from "@webiny/api-core-sql";
import { SqlSchemaSetupConnection, SqlSchemaSetupService } from "./abstractions.js";
import { waitForApiConnection } from "./waitForApiConnection.js";

/** Postgres closes a session of the API's user after it has been idle this long, by default. */
const DEFAULT_IDLE_SESSION_TIMEOUT_MS = 600_000;

/**
 * How long the setup waits, by default, for the API's connection to be accepted when the API
 * connects elsewhere than the setup (RDS Proxy). A new proxy took about 6 minutes after its target
 * registered. The function's timeout (15 minutes) leaves time for the setup itself.
 */
const DEFAULT_API_WAIT_MS = 600_000;

/**
 * Time kept, at the end of the function's, for the wait's last attempt to close its connection and
 * for the setup to return its error. A first deploy's table creation and a 10-minute wait can
 * together take longer than the function may run; the wait then ends this long before the function
 * would be stopped, so the deploy fails with the error that says what to check, not with a timeout.
 */
const RESERVED_AFTER_WAIT_MS = 30_000;

/**
 * The `WEBINY_PG_*` settings below are set on the function by the deployment, next to the
 * connection settings the Lambda connection reads. They are read from the environment, not from
 * `BuildParams`: those are registered in a request's container, and this service runs in the root.
 */
const readMsSetting = (name: string, defaultMs: number): number => {
    const value = process.env[name];
    if (value === undefined || value === "") {
        return defaultMs;
    }
    const ms = Number(value);
    if (!Number.isInteger(ms) || ms < 0) {
        throw new Error(
            `${name} must be a whole number of milliseconds (0 turns it off), not "${value}".`
        );
    }
    return ms;
};

/**
 * Before a storage's setup creates anything: its configured schema must exist, and the session's
 * `current_schema()`, where Postgres creates unqualified tables, must be that schema. It isn't when
 * the `search_path` didn't reach the session (a pooler that dropped it) or the user may not use the
 * schema (Postgres then skips it in the `search_path`). Either way the tables would land elsewhere,
 * e.g. in `public`, so the setup stops instead.
 */
export const assertSetupSchema = async (knex: Knex, pgSchema: PgSchema): Promise<void> => {
    const schema = pgSchema.toString();
    const result = await knex.raw(
        "select current_schema() as current, exists (select 1 from pg_namespace where nspname = ?) as found",
        [schema]
    );
    const row = (result.rows?.[0] ?? {}) as { current: string | null; found: boolean };
    if (!row.found) {
        throw new Error(
            `The schema "${schema}" doesn't exist in the database. Create it, owned by the role the schema setup logs in as, before deploying (see your Postgres provider's one-time role setup).`
        );
    }
    if (row.current !== schema) {
        throw new Error(
            `The schema setup's session would create its tables in ${row.current ? `"${row.current}"` : "no schema"}, not in "${schema}". Check that the connection sends the schema as its search_path and that the setup's role may use the schema (USAGE and CREATE).`
        );
    }
};

/** A storage's id as the setup's lines name it: none for the default storage. */
const isDefaultStorage = (storage: string | undefined): boolean => {
    return TenantStorageId.from(storage).isDefault();
};

/**
 * For every SQL storage of the API, the default storage first (when it is Postgres), then each extra
 * one, on that storage's own connection to its writer (`SqlSchemaSetupConnection`):
 * 1. runs the storage's schema setup (its `SqlSchemaSetupRunner`, in one transaction behind an
 *    advisory lock) on a container built the way a scope on that storage is
 *    (`ApiRequestRegistration`), so it creates every table the storage and the project's modules
 *    use, and the API runs schema-managed;
 * 2. sets `idle_session_timeout` on the database user (`WEBINY_PG_IDLE_SESSION_TIMEOUT_MS`, default
 *    10 minutes, 0 = off), so connections left open by old function copies after a deploy close.
 *    Only when the setup connects as the API's user (`SqlSchemaSetupConnection.user`): on
 *    another user the setting wouldn't reach the API's sessions;
 * 3. on the default storage only: stores the service manifests it is given, where service discovery
 *    reads them. The api deploy passes `core`, `api` and `scheduler`; the admin deploy passes `admin`
 *    alone. With a DynamoDB default storage the deploy stores them in DynamoDB and passes none.
 *
 * Then, for each storage whose API connects elsewhere (RDS Proxy, `SqlSchemaSetupConnection.openApi`),
 * waits until the API's connection is accepted (`WEBINY_PG_API_WAIT_MS`, default 10 minutes, 0 = don't
 * wait), so the deploy fails rather than finishing with an API that can't connect. The storages wait
 * one after another, within one budget.
 *
 * Lines of an extra storage start with its id: `pg-eu: core`. The manifest writer and its table
 * manager are built per call: they work on the connection the call opens and closes.
 */
class SqlSchemaSetupServiceImpl implements SqlSchemaSetupService.Interface {
    public constructor(
        private readonly runners: SqlSchemaSetupRunner.Interface[],
        private readonly request: ApiRequestRegistration.Interface,
        private readonly connections: SqlSchemaSetupConnection.Interface[]
    ) {}

    public async setup({
        serviceManifests,
        deadline
    }: SqlSchemaSetupService.Params): Promise<string[]> {
        // Read before connecting, so a bad setting fails without touching the database.
        const idleSessionTimeoutMs = readMsSetting(
            "WEBINY_PG_IDLE_SESSION_TIMEOUT_MS",
            DEFAULT_IDLE_SESSION_TIMEOUT_MS
        );
        const apiWaitMs = readMsSetting("WEBINY_PG_API_WAIT_MS", DEFAULT_API_WAIT_MS);

        const runners = [
            ...this.runners.filter(runner => isDefaultStorage(runner.storage)),
            ...this.runners.filter(runner => !isDefaultStorage(runner.storage))
        ];
        const steps = runners.map(runner => {
            return { runner, connection: this.connectionOf(runner.storage) };
        });

        if (serviceManifests.length && !steps.some(step => isDefaultStorage(step.runner.storage))) {
            throw new Error(
                "The service manifests are stored on the default storage, and it isn't a SQL storage here. Pass none: the deploy stores them where the default storage keeps them."
            );
        }

        const done: string[] = [];
        for (const { runner, connection } of steps) {
            const lines = await this.setupOnWriter({
                runner,
                connection,
                serviceManifests: isDefaultStorage(runner.storage) ? serviceManifests : [],
                idleSessionTimeoutMs
            });
            done.push(...this.label(runner.storage, lines));
        }

        // After each writer's connection is closed: one connection at a time.
        const start = Date.now();
        for (const { runner, connection } of steps) {
            const openApi = connection.openApi?.bind(connection);
            if (!openApi || apiWaitMs <= 0) {
                continue;
            }
            // One budget for all of them: a proxy that became ready while another was waited for
            // answers at once.
            const left = apiWaitMs - (Date.now() - start);
            const waitMs =
                deadline === undefined
                    ? Math.max(left, 0)
                    : Math.max(Math.min(left, deadline - RESERVED_AFTER_WAIT_MS - Date.now()), 0);
            const line = await waitForApiConnection({ open: openApi, waitMs });
            done.push(...this.label(runner.storage, [line]));
        }

        return done;
    }

    private connectionOf(storage: string | undefined): SqlSchemaSetupConnection.Interface {
        const id = TenantStorageId.from(storage).toString();
        const connection = this.connections.find(item => {
            return TenantStorageId.from(item.storage).toString() === id;
        });
        if (!connection) {
            throw new Error(
                `Storage "${id}" has no schema-setup connection (SqlSchemaSetupConnection), so its schema can't be set up.`
            );
        }
        return connection;
    }

    private label(storage: string | undefined, lines: string[]): string[] {
        if (isDefaultStorage(storage)) {
            return lines;
        }
        const id = TenantStorageId.from(storage).toString();
        return lines.map(line => `${id}: ${line}`);
    }

    private async setupOnWriter(params: {
        runner: SqlSchemaSetupRunner.Interface;
        connection: SqlSchemaSetupConnection.Interface;
        serviceManifests: SqlSchemaSetupService.Params["serviceManifests"];
        idleSessionTimeoutMs: number;
    }): Promise<string[]> {
        const { runner, connection, serviceManifests, idleSessionTimeoutMs } = params;
        const knex = connection.open();
        try {
            if (connection.schema) {
                await assertSetupSchema(knex, connection.schema);
            }
            const done = await runner.run({ request: this.request, knex });

            if (connection.user.isApiUser()) {
                // A role default: it applies to new sessions of this user. ALTER ROLE takes no
                // bindings; the value is a checked integer.
                await knex.raw(
                    `ALTER ROLE CURRENT_USER SET idle_session_timeout = ${idleSessionTimeoutMs}`
                );
                done.push(`idle_session_timeout ${idleSessionTimeoutMs} ms`);
            }

            if (serviceManifests.length) {
                const tableManager = new TableManager(knex, connection.tableNamePrefix);
                await new SqlServiceManifestWriter(knex, tableManager).write(serviceManifests);
                done.push(
                    `service manifests: ${serviceManifests.map(item => item.name).join(", ")}`
                );
            }

            return done;
        } finally {
            await knex.destroy();
        }
    }
}

export const SqlSchemaSetupServiceImplementation = SqlSchemaSetupService.createImplementation({
    implementation: SqlSchemaSetupServiceImpl,
    dependencies: [
        [SqlSchemaSetupRunner, { multiple: true }],
        ApiRequestRegistration,
        [SqlSchemaSetupConnection, { multiple: true }]
    ]
});
