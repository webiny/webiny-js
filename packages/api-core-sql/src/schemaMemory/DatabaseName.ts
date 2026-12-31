import type { Knex } from "knex";

interface ConnectionTarget {
    host?: string;
    port?: number;
    database?: string;
    user?: string;
    options?: string;
}

/*
 * Names a database and schema by everything in the connection's settings that decides which one it
 * reaches. That includes the user and the options: a shared connection pooler can pick the
 * database by either, and without a search path the role picks the schema. Two names for one
 * database only cost a second look, while one name for two would mix them up. Never the password.
 */
export class DatabaseName {
    private constructor(private readonly parts: unknown[]) {}

    /*
     * `null` when the settings don't tell the database: they come from a function, open their own
     * socket, or belong to a driver that connects to no server (an in-memory SQLite database is a
     * new one for every connection).
     */
    static of(knex: Knex): DatabaseName | null {
        const target = DatabaseName.resolveTarget(knex);
        if (!target?.host || !target.database) {
            return null;
        }

        const { host, port, database, user, options } = target;
        const { config } = knex.client;
        return new DatabaseName([host, port, database, user, config.searchPath, options]);
    }

    toString(): string {
        return JSON.stringify(this.parts);
    }

    // The driver's own client reads the settings, so the name follows what it would connect to.
    private static resolveTarget(knex: Knex): ConnectionTarget | null {
        const connection = knex.client?.config?.connection;
        const DriverClient = knex.client?.driver?.Client;
        if (!connection || typeof connection !== "object" || connection.stream || !DriverClient) {
            return null;
        }

        const { connectionString, host, port, database, user, options } = connection;
        if (!connectionString && !(host && database)) {
            return null;
        }

        try {
            // Building a client doesn't connect.
            const client = new DriverClient({
                connectionString,
                host,
                port,
                database,
                user,
                options
            });
            return client.connectionParameters ?? null;
        } catch {
            // Settings the driver can't read fail when Knex connects, with the driver's own error.
            return null;
        }
    }
}
