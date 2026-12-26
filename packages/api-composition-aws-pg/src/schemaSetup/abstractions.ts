import type { Knex } from "knex";
import { createAbstraction } from "@webiny/feature/api";
import type { InputHandler } from "@webiny/api-kernel-core";
import type { IServiceManifest } from "@webiny/api-core/features/serviceDiscovery/index.js";
import type { PgSchema } from "@webiny/api-storage-pg";
import type { SchemaSetupUser } from "./SchemaSetupUser.js";

export const SQL_SCHEMA_SETUP_EVENT_IDENTIFIER = "WebinySqlSchemaSetup";

export interface ISqlSchemaSetupEventPayload {
    /**
     * Service manifests to store for service discovery. Each replaces the stored manifest of the
     * same name; manifests not passed are left as they are.
     */
    serviceManifests?: IServiceManifest[];
}

/**
 * The deploy-time setup of the API on Postgres, invoked by the deployment (not by API traffic) on
 * the API's own function, so it gets the same extensions as every request:
 * `{ "WebinySqlSchemaSetup": { "serviceManifests": [...] } }`.
 */
export interface ISqlSchemaSetupEvent {
    [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: ISqlSchemaSetupEventPayload;
}

export interface ISqlSchemaSetupResult {
    ok: true;
    /** What the setup did, one line per step. */
    done: string[];
}

export interface ISqlSchemaSetupInputHandler extends InputHandler.Interface<
    ISqlSchemaSetupEvent,
    ISqlSchemaSetupResult
> {}

export const SqlSchemaSetupInputHandler = createAbstraction<ISqlSchemaSetupInputHandler>(
    "Db/Sql/SchemaSetupEventHandler"
);

export namespace SqlSchemaSetupInputHandler {
    export type Interface = ISqlSchemaSetupInputHandler;
}

export interface ISqlSchemaSetupConnection {
    /**
     * The id of the storage it connects to: `default` (the deploy's own storage), or an extra
     * storage's. Default: `default`.
     */
    readonly storage?: string;
    /**
     * The storage's table prefix. The default storage stores the service manifests in its
     * `service_manifests` table under it.
     */
    readonly tableNamePrefix?: string;
    /**
     * The schema `open`'s connection puts the storage's tables in (`WEBINY_PG_SCHEMA`, sent as its
     * `search_path`). When set, the setup first checks that the schema exists and that the session's
     * `current_schema()` is that schema, and refuses to create anything otherwise, so tables never
     * land in another schema (e.g. `public`). Unset: the role's own `search_path`, unchecked.
     */
    readonly schema?: PgSchema | null;
    /** Opens the connection the setup runs on. The handler closes it when it's done. */
    open(): Knex;
    /** The user `open` logs in as, compared with the API's (`SchemaSetupUser`). */
    readonly user: SchemaSetupUser;
    /**
     * Opens a connection the way the API's requests do. Set only when they connect somewhere else
     * than `open` does (through RDS Proxy). After the setup, the service opens one per attempt until
     * the database accepts it, so the deploy doesn't finish before the API can connect. The service
     * closes each one.
     */
    openApi?(): Knex;
}

/**
 * The connections the schema setup uses, one registration per SQL storage (the default storage,
 * when it is Postgres, and each extra one). On Lambda, schema changes go to the cluster's writer
 * (`WEBINY_PG_WRITER_HOST`, else `WEBINY_PG_HOST`), not through the RDS Proxy the API uses; the
 * setup then waits until the proxy accepts the API's connections (`openApi`).
 */
export const SqlSchemaSetupConnection = createAbstraction<ISqlSchemaSetupConnection>(
    "Db/Sql/SchemaSetupConnection"
);

export namespace SqlSchemaSetupConnection {
    export type Interface = ISqlSchemaSetupConnection;
}

export interface SqlSchemaSetupServiceParams {
    /** Service manifests to store for service discovery; none leaves the stored ones as they are. */
    serviceManifests: IServiceManifest[];
    /**
     * When the function running the setup is stopped (ms since the epoch), if it has a time limit.
     * The wait for the API's connection ends early enough before it to report why it failed.
     */
    deadline?: number;
}

export interface ISqlSchemaSetupService {
    /**
     * Sets up every SQL storage of the API, each on its own setup connection
     * (`SqlSchemaSetupConnection`), the default storage first: creates its tables and sets the
     * database user's `idle_session_timeout`. Stores the service manifests on the default storage,
     * when it is Postgres. Then, for each storage whose API connects elsewhere
     * (`SqlSchemaSetupConnection.openApi`), waits until that connection is accepted. Every step is
     * idempotent. Returns what it did, one line per step (an extra storage's lines start with its
     * id); throws when a step fails.
     */
    setup(params: SqlSchemaSetupServiceParams): Promise<string[]>;
}

/**
 * The deploy-time setup of the API on Postgres. The schema-setup event handler delegates to it;
 * a project can decorate or replace it like any other implementation.
 */
export const SqlSchemaSetupService = createAbstraction<ISqlSchemaSetupService>(
    "Db/Sql/SchemaSetupService"
);

export namespace SqlSchemaSetupService {
    export type Interface = ISqlSchemaSetupService;
    export type Params = SqlSchemaSetupServiceParams;
}
