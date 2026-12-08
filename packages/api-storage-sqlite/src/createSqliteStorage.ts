import type { Knex } from "knex";
import type { Container } from "@webiny/di";
import { RequestStorage } from "@webiny/api-core";
import { ApiCoreSqlFeature } from "@webiny/api-core-sql";
import { createSqlRequestStorage } from "@webiny/api-core-sql";
import { createSqlTenantStorageBackend } from "@webiny/api-core-sql";
import { registerTenantStorageBackend } from "@webiny/api-core-sql";
import { runSchemaSetupSteps } from "@webiny/api-core-sql";
import { setSqlServiceManifestLoader } from "@webiny/api-core-sql";
import { SqlConnectionFeature } from "@webiny/api-core-sql";
import { type SqlDialect } from "@webiny/api-core-sql";
import { SqlSchemaConfig } from "@webiny/api-core-sql";
import { SqlSchemaSetupRunner } from "@webiny/api-core-sql";
import { type SqlStorage } from "@webiny/api-core-sql";
import { type SqlStorageIdentityParams } from "@webiny/api-core-sql";
import { createDefaultTenantStorageBackend } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { type TenantStorageBackend } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { HeadlessCmsSqlFeature } from "@webiny/api-headless-cms-sql";
import { AcoSqlFeature } from "@webiny/api-aco-sql";
import { AuditLogsSqlFeature } from "@webiny/api-audit-logs-sql";
import { WebsocketsSqlFeature } from "@webiny/api-websockets-sql";

export interface CreateSqliteStorageParams extends SqlStorageIdentityParams {
    /** The connection: `createSqliteConnection()`. */
    knex: Knex;
    tableNamePrefix?: string;
}

/** The storage's family, as `TenantStorages` lists it. */
const SQLITE_STORAGE_TYPE = "sqlite";
/** The connection's database family, registered with it as `SqlDialect`. */
const SQLITE_DIALECT: SqlDialect.Name = "sqlite";
const SQLITE_STORAGE_LABEL = "SQLite";

/*
 * The storage's parts of a tenant scope: SQL core (tenancy, security, users, key-value store), the
 * SQL CMS, ACO folder-level permissions, audit logs and the websocket connection registry. The SQL
 * CMS has no settings, so it is part of the storage rather than a module the project adds. Each runs
 * on the scope's connection and table settings: the root's for the default storage, the scope's own
 * for an extra one.
 */
const registerSqliteParts = (container: Container): void => {
    ApiCoreSqlFeature.register(container);
    HeadlessCmsSqlFeature.register(container, {
        tableNamePrefix: container.resolve(SqlSchemaConfig).tableNamePrefix
    });
    AcoSqlFeature.register(container);
    AuditLogsSqlFeature.register(container);
    WebsocketsSqlFeature.register(container);
};

const SqliteRequestStorage: RequestStorage.Interface = createSqlRequestStorage(registerSqliteParts);

/** Whether the storage's schema is set up. Shared by the storage's root settings and its runner. */
interface SchemaState {
    managed: boolean;
}

/*
 * SQLite has one writer, so setup takes no lock: a plain transaction, so a failure leaves nothing
 * half-made. It creates the tables the lazy checks would: those of core, audit logs, websockets, the
 * CMS (models, groups, entries) and ACO, plus any module's in the project's extensions (the
 * self-hosted auth logins).
 */
class SqliteSchemaSetupRunner implements SqlSchemaSetupRunner.Interface {
    public constructor(
        private readonly root: Container,
        private readonly knex: Knex,
        private readonly tableNamePrefix: string | undefined,
        private readonly state: SchemaState,
        public readonly storage: string,
        /** An extra storage's backend on the setup's connection; none for the default storage. */
        private readonly backendOn?: (knex: Knex) => TenantStorageBackend.Interface
    ) {}

    public async run(params: SqlSchemaSetupRunner.RunParams): Promise<string[]> {
        const knex = params.knex ?? this.knex;
        const done = await knex.transaction(async trx => {
            return runSchemaSetupSteps({
                root: this.root,
                knex: trx,
                dialect: SQLITE_DIALECT,
                tableNamePrefix: this.tableNamePrefix,
                request: params.request,
                backend: this.backendOn?.(trx)
            });
        });
        this.state.managed = true;
        return done;
    }
}

class SqliteStorage implements SqlStorage {
    public readonly id: string;
    public readonly knex: Knex;
    private readonly storageId: TenantStorageId;
    public readonly tableNamePrefix?: string;
    private readonly label: string;
    private readonly retired: boolean;
    private readonly state: SchemaState = { managed: false };

    public constructor(params: CreateSqliteStorageParams) {
        this.storageId = TenantStorageId.from(params.id);
        this.id = this.storageId.toString();
        this.label = params.label ?? SQLITE_STORAGE_LABEL;
        this.retired = params.retired === true;
        this.knex = params.knex;
        this.tableNamePrefix = params.tableNamePrefix;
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
     * `SqliteRequestStorage`, which the default storage's backend registers.
     */
    private registerAsDefault(container: Container): void {
        SqlConnectionFeature.register(container, {
            knex: this.knex,
            dialect: SQLITE_DIALECT,
            tableNamePrefix: this.tableNamePrefix,
            schemaManaged: () => this.state.managed
        });
        setSqlServiceManifestLoader({
            knex: this.knex,
            tableNamePrefix: this.tableNamePrefix,
            schemaManaged: () => this.state.managed
        });
        container.registerInstance(RequestStorage, SqliteRequestStorage);
        registerTenantStorageBackend(
            container,
            createDefaultTenantStorageBackend({ type: SQLITE_STORAGE_TYPE, label: this.label })
        );
        container.registerInstance(
            SqlSchemaSetupRunner,
            new SqliteSchemaSetupRunner(
                container,
                this.knex,
                this.tableNamePrefix,
                this.state,
                this.id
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
            new SqliteSchemaSetupRunner(
                container,
                this.knex,
                this.tableNamePrefix,
                this.state,
                this.id,
                // The setup's connection is a transaction: nothing is set up yet.
                knex => this.backendOn(knex, () => false)
            )
        );
    }

    private backendOn(knex: Knex, schemaManaged: () => boolean): TenantStorageBackend.Interface {
        return createSqlTenantStorageBackend({
            id: this.id,
            label: this.label,
            type: SQLITE_STORAGE_TYPE,
            retired: this.retired,
            connection: {
                knex,
                dialect: SQLITE_DIALECT,
                tableNamePrefix: this.tableNamePrefix,
                schemaManaged
            },
            registerParts: registerSqliteParts
        });
    }
}

/**
 * The SQLite storage of the Webiny API, for the standalone server with `<Infra.Sqlite>`. It reads no
 * build params and takes no settings beyond its table prefix and, for an extra storage, its id. As
 * the default storage, it registers in the root only the connection and its settings, and its
 * `SqlSchemaSetupRunner`; its storages register in each tenant scope (`RequestStorage`). As an extra
 * storage, see `SqlStorage.register`.
 */
export function createSqliteStorage(params: CreateSqliteStorageParams): SqlStorage {
    return new SqliteStorage(params);
}
