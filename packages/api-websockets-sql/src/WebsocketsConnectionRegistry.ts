import { WebinyError } from "@webiny/error";
import type { Knex } from "knex";
import { KnexClient } from "@webiny/api-core-sql";
import { SqlSchemaConfig } from "@webiny/api-core-sql";
import { SqlSchemaSetup } from "@webiny/api-core-sql";
import { TableManager } from "@webiny/api-core-sql";
import { ConnectionRegistry } from "@webiny/api-websockets/features/ConnectionRegistry/abstractions.js";
import { TableName } from "~/TableName/abstractions.js";
import { toIsoString } from "~/toIsoString.js";

interface ConnectionRow {
    connectionId: string;
    identityId: string;
    identityDisplayName: string;
    identityType: string;
    tenant: string;
    endpoint: string;
    connectedOn: string;
    lastSeen: string | null;
    owner: string | null;
}

const BASE_TABLE_NAME = "WebsocketsConnections";

/*
 * Runs `change` unless `isDone` already holds. After an upgrade every browser reconnects at once, so
 * several calls, in one process or in several, can find the same table or column missing; all but
 * the first then fail because it exists by now. A failure after which `isDone` holds was one of
 * those and is not an error.
 */
const applyOnce = async (
    isDone: () => Promise<boolean>,
    change: () => Promise<unknown>
): Promise<void> => {
    const done = await isDone();
    if (done) {
        return;
    }
    try {
        await change();
    } catch (error) {
        const doneByAnotherCall = await isDone();
        if (doneByAnotherCall) {
            return;
        }
        throw error;
    }
};

class WebsocketsConnectionRegistryImpl implements ConnectionRegistry.Interface {
    private readonly knex;
    private readonly tableName;
    private readonly tables: TableManager;
    /*
     * Creates or upgrades the table on first use. The registry is built for every request;
     * `TableManager` keeps what it learned for the process, so this checks the table once per
     * process and connection, and never when the schema is managed (`SqlSchemaConfig`).
     */
    private readonly prepareTable: () => Promise<void>;

    public constructor(
        knex: KnexClient.Interface,
        tableName: TableName.Interface,
        schemaConfig?: SqlSchemaConfig.Interface
    ) {
        this.knex = knex;
        this.tableName = tableName.resolve(BASE_TABLE_NAME);
        // `tableName` already carries the prefix, so the manager adds none.
        this.tables = new TableManager(knex.client, "", {
            schemaManaged: () => schemaConfig?.isManaged() === true
        });
        this.prepareTable = this.tables.define(
            this.tableName,
            table => this.createColumns(table),
            () => this.upgradeTable()
        );
    }

    public async register(
        event: ConnectionRegistry.RegisterParams
    ): Promise<ConnectionRegistry.Data> {
        try {
            await this.prepareTable();

            const row: ConnectionRow = {
                connectionId: event.connectionId,
                identityId: event.identity.id,
                identityDisplayName: event.identity.displayName,
                identityType: event.identity.type,
                tenant: event.tenant,
                endpoint: event.endpoint,
                connectedOn: event.connectedOn,
                lastSeen: new Date().toISOString(),
                owner: event.owner ?? null
            };

            await this.knex.client<ConnectionRow>(this.tableName).insert(row);

            return this.toData(row);
        } catch (err) {
            throw WebinyError.from(err, {
                message: "Could not register websockets connection.",
                code: "REGISTER_CONNECTION_ERROR",
                data: { event }
            });
        }
    }

    public async unregister(event: ConnectionRegistry.UnregisterParams): Promise<void> {
        try {
            await this.prepareTable();

            const existing = await this.knex
                .client<ConnectionRow>(this.tableName)
                .where("connectionId", event.connectionId)
                .first();

            if (!existing) {
                throw new WebinyError(
                    `Connection "${event.connectionId}" does not exist.`,
                    "CONNECTION_NOT_FOUND",
                    { connectionId: event.connectionId }
                );
            }

            await this.knex
                .client<ConnectionRow>(this.tableName)
                .where("connectionId", event.connectionId)
                .delete();
        } catch (err) {
            throw WebinyError.from(err, {
                message: "Could not unregister websockets connection.",
                code: "UNREGISTER_CONNECTION_ERROR",
                data: { event }
            });
        }
    }

    public async listViaConnections(connections: string[]): Promise<ConnectionRegistry.Data[]> {
        try {
            await this.prepareTable();

            const rows = await this.knex
                .client<ConnectionRow>(this.tableName)
                .whereIn("connectionId", connections);

            return rows.map(row => this.toData(row));
        } catch (err) {
            throw WebinyError.from(err, {
                message: "Could not list websockets connections by connection IDs.",
                code: "LIST_VIA_CONNECTIONS_ERROR",
                data: { connections }
            });
        }
    }

    public async listViaIdentity(identity: string): Promise<ConnectionRegistry.Data[]> {
        try {
            await this.prepareTable();

            const rows = await this.knex
                .client<ConnectionRow>(this.tableName)
                .where("identityId", identity);

            return rows.map(row => this.toData(row));
        } catch (err) {
            throw WebinyError.from(err, {
                message: "Could not list websockets connections by identity.",
                code: "LIST_VIA_IDENTITY_ERROR",
                data: { identity }
            });
        }
    }

    public async listViaTenant(tenant: string): Promise<ConnectionRegistry.Data[]> {
        try {
            await this.prepareTable();

            const rows = await this.knex
                .client<ConnectionRow>(this.tableName)
                .where("tenant", tenant);

            return rows.map(row => this.toData(row));
        } catch (err) {
            throw WebinyError.from(err, {
                message: "Could not list websockets connections by tenant.",
                code: "LIST_VIA_TENANT_ERROR",
                data: { tenant }
            });
        }
    }

    public async listAll(): Promise<ConnectionRegistry.Data[]> {
        try {
            await this.prepareTable();

            const rows = await this.knex.client<ConnectionRow>(this.tableName).select("*");

            return rows.map(row => this.toData(row));
        } catch (err) {
            throw WebinyError.from(err, {
                message: "Could not list all websockets connections.",
                code: "LIST_ALL_CONNECTIONS_ERROR"
            });
        }
    }

    public async updateLastSeen(connectionId: string): Promise<void> {
        try {
            await this.prepareTable();

            await this.knex
                .client<ConnectionRow>(this.tableName)
                .where("connectionId", connectionId)
                .update({ lastSeen: new Date().toISOString() });
        } catch (err) {
            throw WebinyError.from(err, {
                message: "Could not update lastSeen for websockets connection.",
                code: "UPDATE_LAST_SEEN_ERROR",
                data: { connectionId }
            });
        }
    }

    public async listStale(olderThan: Date): Promise<ConnectionRegistry.Data[]> {
        try {
            await this.prepareTable();

            const threshold = olderThan.toISOString();

            const rows = await this.knex.client<ConnectionRow>(this.tableName).where(qb => {
                qb.where("lastSeen", "<", threshold).orWhereNull("lastSeen");
            });

            return rows.map(row => this.toData(row));
        } catch (err) {
            throw WebinyError.from(err, {
                message: "Could not list stale websockets connections.",
                code: "LIST_STALE_CONNECTIONS_ERROR",
                data: { olderThan }
            });
        }
    }

    /* Creates the table, or upgrades one that exists, whatever the mode (deploy-time schema setup). */
    public setupSchema(): Promise<void> {
        return this.tables.setup();
    }

    private createColumns(table: Knex.CreateTableBuilder): void {
        table.text("connectionId").notNullable().primary();
        table.text("identityId").notNullable();
        table.text("identityDisplayName").notNullable();
        table.text("identityType").notNullable();
        table.text("tenant").notNullable();
        table.text("endpoint").notNullable();
        table.datetime("connectedOn").notNullable();
        table.datetime("lastSeen").nullable();
        table.text("owner").nullable();
        table.index(["identityId"]);
        table.index(["tenant"]);
    }

    /*
     * Brings a table created by an older version up to date. Runs once per process on a table that
     * already existed. `schema` is read fresh in each call below: it is a new builder on every read,
     * and one builder reused would run the statements queued on it before.
     */
    private async upgradeTable(): Promise<void> {
        await this.migrateEndpoint();
        await this.migrateLastSeen();
        await this.migrateOwner();
    }

    private async migrateEndpoint(): Promise<void> {
        const hasEndpoint = await this.knex.client.schema.hasColumn(this.tableName, "endpoint");
        if (hasEndpoint) {
            return;
        }

        await this.knex.client.schema.alterTable(this.tableName, table => {
            table.text("endpoint").nullable();
        });

        await this.knex.client(this.tableName).update({
            endpoint: this.knex.client.raw("'https://' || \"domainName\" || '/' || \"stage\"")
        });

        await this.knex.client.schema.alterTable(this.tableName, table => {
            table.text("endpoint").notNullable().alter();
            table.dropColumn("domainName");
            table.dropColumn("stage");
        });
    }

    private async migrateLastSeen(): Promise<void> {
        await applyOnce(
            () => this.knex.client.schema.hasColumn(this.tableName, "lastSeen"),
            () => {
                return this.knex.client.schema.alterTable(this.tableName, table => {
                    table.datetime("lastSeen").nullable();
                });
            }
        );
    }

    private async migrateOwner(): Promise<void> {
        await applyOnce(
            () => this.knex.client.schema.hasColumn(this.tableName, "owner"),
            () => {
                return this.knex.client.schema.alterTable(this.tableName, table => {
                    table.text("owner").nullable();
                });
            }
        );
    }

    private toData(row: ConnectionRow): ConnectionRegistry.Data {
        return {
            connectionId: row.connectionId,
            identity: {
                id: row.identityId,
                displayName: row.identityDisplayName,
                type: row.identityType
            },
            tenant: row.tenant,
            endpoint: row.endpoint,
            connectedOn: toIsoString(row.connectedOn),
            owner: row.owner ?? undefined
        };
    }
}

export const WebsocketsConnectionRegistry = ConnectionRegistry.createImplementation({
    implementation: WebsocketsConnectionRegistryImpl,
    dependencies: [KnexClient, TableName, [SqlSchemaConfig, { optional: true }]]
});

/** The `websockets` schema setup step: the connections table, created and migrated. */
class WebsocketsSchemaSetupImpl implements SqlSchemaSetup.Interface {
    public readonly name = "websockets";

    public constructor(
        private readonly knex: KnexClient.Interface,
        private readonly tableName: TableName.Interface
    ) {}

    public setup(): Promise<void> {
        const registry = new WebsocketsConnectionRegistryImpl(this.knex, this.tableName);
        return registry.setupSchema();
    }
}

export const WebsocketsSchemaSetup = SqlSchemaSetup.createImplementation({
    implementation: WebsocketsSchemaSetupImpl,
    dependencies: [KnexClient, TableName]
});
