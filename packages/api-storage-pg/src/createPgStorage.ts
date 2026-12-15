import type { Knex } from "knex";
import type { Container } from "@webiny/di";
import { RequestStorage } from "@webiny/api-core";
import {
    ApiCoreSqlFeature,
    createSqlRequestStorage,
    createSqlTenantStorageBackend,
    registerTenantStorageBackend,
    runSchemaSetupSteps,
    setSqlServiceManifestLoader,
    SqlConnectionFeature,
    type SqlDialect,
    SqlSchemaSetupRunner,
    type SqlStorage,
    type SqlStorageIdentityParams
} from "@webiny/api-core-sql";
import {
    createDefaultTenantStorageBackend,
    TenantStorageId,
    type TenantStorageBackend
} from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { WebsocketsSqlFeature } from "@webiny/api-websockets-sql";
import { AuditLogsSqlFeature } from "@webiny/api-audit-logs-sql";
import { createPgConnection } from "./createPgConnection.js";
import { readPgSchemaSetupEnv } from "./readPgSchemaSetupEnv.js";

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
     * destroys it when it's done. Default, for the default storage: a connection with the
     * `WEBINY_PG_SETUP_*` settings (`readPgSchemaSetupEnv`) when any of them is set; otherwise, and
     * for an extra storage, the setup runs on `knex`.
     */
    setupKnex?: () => Knex;
}

/*
 * The default storage's setup connection from the `WEBINY_PG_SETUP_*` settings, read when the storage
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
            "The Postgres storage has no CMS storage: add <HeadlessCmsPg /> (from @webiny/api-headless-cms-pg/project) to webiny.config.tsx."
    }
];

/** The storage's family, as `TenantStorages` lists it. */
const PG_STORAGE_TYPE = "postgres";
/** The connection's database family, registered with it as `SqlDialect`. */
const PG_DIALECT: SqlDialect.Name = "postgres";
const PG_STORAGE_LABEL = "Postgres";

/*
 * The storage's parts of a tenant scope: SQL core (tenancy, security, users, key-value store), audit
 * logs and the websocket connection registry. Each runs on the scope's connection and table settings:
 * the root's for the default storage, the scope's own for an extra one.
 */
const registerPgParts = (container: Container): void => {
    ApiCoreSqlFeature.register(container);
    AuditLogsSqlFeature.register(container);
    WebsocketsSqlFeature.register(container);
};

const PgRequestStorage: RequestStorage.Interface = createSqlRequestStorage(registerPgParts);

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
 * It all runs in one transaction that first takes an advisory lock, so several processes starting
 * together run it one after another: the second finds everything in place. A failure rolls the
 * whole setup back. The parts that lock on their own (the CMS and the folder catalog) nest in this
 * transaction, so they don't wait for themselves.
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
        /** An extra storage's backend on the setup's connection; none for the default storage. */
        private readonly backendOn?: (knex: Knex) => TenantStorageBackend.Interface
    ) {}

    /*
     * On the connection the caller hands it, else on the setup's own, which it closes afterwards,
     * else on the storage's.
     */
    public async run(params: SqlSchemaSetupRunner.RunParams): Promise<string[]> {
        if (params.knex || !this.openSetupKnex) {
            return this.runOn(params.knex ?? this.knex, params);
        }
        const setupKnex = this.openSetupKnex();
        try {
            return await this.runOn(setupKnex, params);
        } finally {
            await setupKnex.destroy();
        }
    }

    private async runOn(knex: Knex, params: SqlSchemaSetupRunner.RunParams): Promise<string[]> {
        const done = await knex.transaction(async trx => {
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
        return done;
    }
}

class PgStorage implements SqlStorage {
    public readonly id: string;
    public readonly knex: Knex;
    private readonly storageId: TenantStorageId;
    public readonly tableNamePrefix?: string;
    private readonly label: string;
    private readonly retired: boolean;
    private readonly state: SchemaState;
    private readonly openSetupKnex: (() => Knex) | undefined;

    public constructor(params: CreatePgStorageParams) {
        this.storageId = TenantStorageId.from(params.id);
        this.id = this.storageId.toString();
        this.label = params.label ?? PG_STORAGE_LABEL;
        this.retired = params.retired === true;
        this.knex = params.knex;
        this.tableNamePrefix = params.tableNamePrefix;
        this.state = { managed: params.schemaManaged === true };
        // The `WEBINY_PG_SETUP_*` settings are the default storage's: an extra one has its own env.
        this.openSetupKnex =
            params.setupKnex ?? (this.storageId.isDefault() ? setupConnectionFromEnv() : undefined);
    }

    public register(container: Container): void {
        if (this.storageId.isDefault()) {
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
            createDefaultTenantStorageBackend({ type: PG_STORAGE_TYPE, label: this.label })
        );
        container.registerInstance(
            SqlSchemaSetupRunner,
            new PgSchemaSetupRunner(
                container,
                this.knex,
                this.tableNamePrefix,
                this.state,
                this.id,
                this.openSetupKnex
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
                // The setup's connection is a transaction: nothing is set up yet.
                knex => this.backendOn(knex, () => false)
            )
        );
    }

    private backendOn(knex: Knex, schemaManaged: () => boolean): TenantStorageBackend.Interface {
        return createSqlTenantStorageBackend({
            id: this.id,
            label: this.label,
            type: PG_STORAGE_TYPE,
            retired: this.retired,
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
 * (the standalone server and AWS Lambda): SQL core, websockets and audit logs. It is the deploy's
 * default storage, or, with an `id`, an extra storage that only the tenants naming it in
 * `settings.storage` run on (see `SqlStorage.register`). Generic: it holds no
 * CMS and no ACO. Those are modules the project adds with its extensions (`<HeadlessCmsPg />`,
 * `<AcoPg />`), which run on what the storage registers: the connection, the table prefix and the
 * schema-managed setting. Without the CMS module, its schema setup fails, naming it.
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
