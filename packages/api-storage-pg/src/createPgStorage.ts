import type { Knex } from "knex";
import type { Container } from "@webiny/di";
import { RequestStorage } from "@webiny/api-core";
import {
    ApiCoreSqlFeature,
    PgCoreTenantCopyFeature,
    createSqlRequestStorage,
    createSqlTenantStorageBackend,
    registerTenantStorageBackend,
    runSchemaSetupSteps,
    setSqlServiceManifestLoader,
    SqlConnectionFeature,
    type SqlDialect,
    SqlSchemaSetupRunner,
    type SqlStorage,
    SqlStorageConnection,
    SqlStorageIdentity,
    type SqlStorageIdentityParams
} from "@webiny/api-core-sql";
import {
    createDefaultTenantStorageBackend,
    type TenantStorageBackend
} from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { WebsocketsSqlFeature } from "@webiny/api-websockets-sql";
import { AuditLogsSqlFeature } from "@webiny/api-audit-logs-sql";
import { PgAuditLogsTenantCopyFeature } from "@webiny/api-audit-logs-sql";
import { createPgConnection } from "./createPgConnection.js";
import { readPgSchemaSetupEnv } from "./readPgSchemaSetupEnv.js";
import { PgSchema } from "./PgSchema.js";
import { assertSetupSchema } from "./assertSetupSchema.js";
import {
    getPgConnectionErrorHandlers,
    setPgConnectionErrorHandlers
} from "./connectionRetry/index.js";

export interface CreatePgStorageParams extends SqlStorageIdentityParams {
    /** The connection: `createPgConnection()` on a server, `createLambdaPgConnection()` on Lambda. */
    knex: Knex;
    tableNamePrefix?: string;
    /**
     * The schema was set up before the API took traffic (at deploy time, by the schema-setup
     * event), so no part of the storage checks for or creates tables at runtime. Off by default:
     * the storage becomes schema-managed once its `SqlSchemaSetupRunner` ran, and until then checks
     * and creates each table on first use.
     */
    schemaManaged?: boolean;
    /**
     * Opens the connection the storage's schema setup runs on when whoever runs the setup hands it
     * none (the standalone server at start; the AWS schema-setup event brings its own). The setup
     * destroys it when it's done. Default, for a main storage: a connection with the
     * `WEBINY_PG_SETUP_*` settings (`readPgSchemaSetupEnv`) when any of them is set; otherwise, and
     * for a tenant storage, the setup runs on `knex`. A tenant storage's comes from its entry in
     * `WEBINY_TENANT_STORAGES` (`createPgTenantStorages`).
     */
    setupKnex?: () => Knex;
    /**
     * The schema the storage's tables live in, which its connections send as their `search_path`.
     * When the storage's schema setup runs on a connection of its own (no `knex` handed to `run`),
     * it first checks that the schema exists and is the session's `current_schema()`
     * (`assertSetupSchema`), so tables never land elsewhere. A caller that hands its own connection
     * checks it itself, as the AWS schema setup does. `null`: no check, as on a local Postgres that
     * names no schema. Default, for a main storage: `WEBINY_PG_SCHEMA`; for a tenant storage: none
     * (its entry's, from `createPgTenantStorages`).
     */
    schema?: PgSchema | null;
}

/*
 * A main storage's setup connection from the `WEBINY_PG_SETUP_*` settings, read when the storage
 * is built, as its own connection's settings were: none when they aren't set.
 */
const setupConnectionFromEnv = (): (() => Knex) | undefined => {
    const setupEnv = readPgSchemaSetupEnv();
    if (!setupEnv) {
        return undefined;
    }
    return () => createPgConnection({ env: setupEnv });
};

/** What the API on Postgres can't run without: the CMS storage is a module the project adds. */
const REQUIRED_MODULES = [
    {
        name: "cms",
        message:
            "The Postgres storage has no CMS storage. Configure the database in webiny.config.tsx with the database component that brings it, such as <Infra.Core.Postgres />, <Infra.Core.Pglite /> or <Infra.Core.AuroraPostgres />."
    }
];

/** The storage's family, as `TenantStorages` lists it. */
const PG_STORAGE_TYPE = "postgres";
/** The connection's database family, registered with it as `SqlDialect`. */
const PG_DIALECT: SqlDialect.Name = "postgres";
const PG_STORAGE_LABEL = "Postgres";

/*
 * The storage's parts of a tenant scope: SQL core (tenancy, security, users, key-value store) and
 * audit logs, and what copies a tenant's data from or to them. Each runs on the scope's connection
 * and table settings: the root's for the default storage, the scope's own for an extra one.
 */
const registerPgParts = (container: Container): void => {
    ApiCoreSqlFeature.register(container);
    PgCoreTenantCopyFeature.register(container);
    AuditLogsSqlFeature.register(container);
    PgAuditLogsTenantCopyFeature.register(container);
};

/*
 * The default storage also lists the open websocket connections of every tenant, which are root's
 * data: a scope on an extra storage reaches them through root's scope (`WebsocketsFeature`).
 */
const registerDefaultPgParts = (container: Container): void => {
    registerPgParts(container);
    WebsocketsSqlFeature.register(container);
};

const PgRequestStorage: RequestStorage.Interface = createSqlRequestStorage(registerDefaultPgParts);

/**
 * The advisory lock every schema setup of one storage takes. Keyed by the table prefix, so storages
 * of different prefixes in one database don't wait for each other.
 */
const setupLockKey = (tableNamePrefix?: string): string => {
    return `${tableNamePrefix ?? ""}webiny_schema_setup`;
};

/** Whether the storage's schema is set up. Shared by the storage's root settings and its runner. */
interface SchemaState {
    managed: boolean;
}

/*
 * It runs in one transaction that first takes an advisory lock, so several processes starting
 * together run it one after another: the second finds everything in place. A failure rolls the
 * whole setup back. The parts that lock on their own (the CMS and the folder catalog) nest in this
 * transaction, so they don't wait for themselves. Only what Postgres refuses in a transaction comes
 * after it, without the lock (`ISqlSchemaSetup.afterCommit`).
 */
class PgSchemaSetupRunner implements SqlSchemaSetupRunner.Interface {
    public constructor(
        private readonly root: Container,
        private readonly knex: Knex,
        private readonly tableNamePrefix: string | undefined,
        private readonly state: SchemaState,
        public readonly storage: string,
        /** Opens the setup's own connection, when it has one (`CreatePgStorageParams.setupKnex`). */
        private readonly openSetupKnex: (() => Knex) | undefined,
        /** The schema its own connections must create the tables in; `null` when none is set. */
        private readonly schema: PgSchema | null,
        /** An extra storage's backend on the setup's connection; none for the default storage. */
        private readonly backendOn?: (knex: Knex) => TenantStorageBackend.Interface
    ) {}

    /*
     * On the connection the caller hands it, which the caller checked; else on the setup's own,
     * which it closes afterwards, else on the storage's, after checking the schema on either.
     */
    public async run(params: SqlSchemaSetupRunner.RunParams): Promise<string[]> {
        if (params.knex) {
            return this.runOn(params.knex, params, null);
        }
        if (!this.openSetupKnex) {
            return this.runOn(this.knex, params, this.schema);
        }
        // The same storage, so the same connection type and error handlers as its API connection.
        const setupKnex = this.openSetupKnex();
        const errorHandlers = getPgConnectionErrorHandlers(this.knex);
        if (errorHandlers) {
            setPgConnectionErrorHandlers(setupKnex, errorHandlers);
        }
        try {
            return await this.runOn(setupKnex, params, this.schema);
        } finally {
            await setupKnex.destroy();
        }
    }

    private async runOn(
        knex: Knex,
        params: SqlSchemaSetupRunner.RunParams,
        schema: PgSchema | null
    ): Promise<string[]> {
        const steps = await knex.transaction(async trx => {
            // Before anything is created, in the session that creates it.
            if (schema) {
                await assertSetupSchema(trx, schema);
            }
            await trx.raw("SELECT pg_advisory_xact_lock(hashtext(?))", [
                setupLockKey(this.tableNamePrefix)
            ]);
            return runSchemaSetupSteps({
                root: this.root,
                knex: trx,
                dialect: PG_DIALECT,
                tableNamePrefix: this.tableNamePrefix,
                request: params.request,
                required: REQUIRED_MODULES,
                backend: this.backendOn?.(trx)
            });
        });
        this.state.managed = true;
        await steps.afterCommit(knex);
        return steps.names;
    }
}

class PgStorage implements SqlStorage {
    public readonly id: string;
    public readonly isDefault: boolean;
    public readonly knex: Knex;
    private readonly identity: SqlStorageIdentity;
    public readonly tableNamePrefix?: string;
    private readonly state: SchemaState;
    private readonly openSetupKnex: (() => Knex) | undefined;
    private readonly schema: PgSchema | null;

    public constructor(params: CreatePgStorageParams) {
        this.identity = SqlStorageIdentity.from(params, PG_STORAGE_LABEL);
        this.id = this.identity.id;
        this.isDefault = this.identity.isDefault;
        this.knex = params.knex;
        this.tableNamePrefix = params.tableNamePrefix;
        this.state = { managed: params.schemaManaged === true };
        // The `WEBINY_PG_*` settings are the main storage's: a tenant storage has its own, also when
        // it is the default one.
        this.openSetupKnex =
            params.setupKnex ?? (this.identity.isMain ? setupConnectionFromEnv() : undefined);
        this.schema =
            params.schema !== undefined
                ? params.schema
                : this.identity.isMain
                  ? PgSchema.parse(process.env.WEBINY_PG_SCHEMA)
                  : null;
    }

    /*
     * The storage's connection is registered as a `SqlStorageConnection`: it gets the error handlers
     * of its connection type (its `SqlConnectionType/<id>` build param) in one step after the
     * storages register (`attachSqlConnectionErrorHandlers`), because they come from extensions.
     * Its schema setup's connections get the same handlers when they open.
     */
    public register(container: Container): void {
        container.registerInstance(SqlStorageConnection, {
            storage: this.id,
            useErrorHandlers: handlers => {
                setPgConnectionErrorHandlers(this.knex, { storage: this.id, handlers });
            }
        });
        if (this.isDefault) {
            this.registerAsDefault(container);
            return;
        }
        this.registerAsExtra(container);
    }

    /*
     * The root gets the connection and its settings, the schema setup runner, and service discovery
     * reads the manifests on the connection. Every storage is registered per scope, by
     * `PgRequestStorage`, which the default storage's backend registers.
     */
    private registerAsDefault(container: Container): void {
        SqlConnectionFeature.register(container, {
            knex: this.knex,
            dialect: PG_DIALECT,
            tableNamePrefix: this.tableNamePrefix,
            schemaManaged: () => this.state.managed
        });
        setSqlServiceManifestLoader({
            knex: this.knex,
            tableNamePrefix: this.tableNamePrefix,
            schemaManaged: () => this.state.managed
        });
        container.registerInstance(RequestStorage, PgRequestStorage);
        registerTenantStorageBackend(
            container,
            createDefaultTenantStorageBackend({
                id: this.identity.declaredId,
                type: PG_STORAGE_TYPE,
                label: this.identity.label
            })
        );
        container.registerInstance(
            SqlSchemaSetupRunner,
            new PgSchemaSetupRunner(
                container,
                this.knex,
                this.tableNamePrefix,
                this.state,
                this.id,
                this.openSetupKnex,
                this.schema
            )
        );
    }

    /*
     * The root gets only the storage's backend and its schema setup runner: the connection is
     * registered in each scope on the storage, never in the root, where it would replace the default
     * storage's. Service discovery stays on the default storage.
     */
    private registerAsExtra(container: Container): void {
        registerTenantStorageBackend(
            container,
            this.backendOn(this.knex, () => this.state.managed)
        );
        container.registerInstance(
            SqlSchemaSetupRunner,
            new PgSchemaSetupRunner(
                container,
                this.knex,
                this.tableNamePrefix,
                this.state,
                this.id,
                this.openSetupKnex,
                this.schema,
                // The setup's connection is a transaction: nothing is set up yet.
                knex => this.backendOn(knex, () => false)
            )
        );
    }

    private backendOn(knex: Knex, schemaManaged: () => boolean): TenantStorageBackend.Interface {
        return createSqlTenantStorageBackend({
            id: this.id,
            label: this.identity.label,
            type: PG_STORAGE_TYPE,
            retired: this.identity.retired,
            connection: {
                knex,
                dialect: PG_DIALECT,
                tableNamePrefix: this.tableNamePrefix,
                schemaManaged
            },
            registerParts: registerPgParts
        });
    }
}

/**
 * The Postgres SQL storage of the Webiny API, shared by every transport that runs it on Postgres
 * (the standalone server and AWS Lambda): SQL core, audit logs and, as the default storage, the
 * websocket connections. It is the project's main storage, or, with an `id`, a tenant storage that
 * the tenants naming it in `settings.storage` run on. A main storage is the deploy's default storage,
 * and so is a tenant storage with `isDefault`: it registers what a main one does, on its own settings
 * (see `SqlStorage.register`). Generic: it holds no CMS and no ACO. Those are modules the project adds
 * with its extensions (`<HeadlessCmsPg />`, `<AcoPg />`), which run on what the storage registers: the
 * connection, the table prefix and the schema-managed setting. Without the CMS module, its schema
 * setup fails, naming it.
 *
 * In the root it registers only the connection and its settings, and its `SqlSchemaSetupRunner`;
 * its storages register in each request's container (`RequestStorage`).
 *
 * Identity is not part of it: each transport brings its own (self-hosted auth on the standalone
 * server, the project's identity provider on Lambda).
 */
export function createPgStorage(params: CreatePgStorageParams): SqlStorage {
    return new PgStorage(params);
}
