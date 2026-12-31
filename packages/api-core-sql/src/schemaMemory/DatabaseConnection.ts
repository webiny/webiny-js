import type { Knex } from "knex";
import { DatabaseName } from "./DatabaseName.js";

/*
 * The connection behind a Knex instance. A transaction stands for the connection it runs on: Knex
 * gives it that connection's config.
 */
export class DatabaseConnection {
    private static readonly keys = new WeakMap<object, string>();
    private static unnamed = 0;

    private constructor(private readonly knex: Knex) {}

    static from(knex: Knex): DatabaseConnection {
        return new DatabaseConnection(knex);
    }

    /*
     * The object that stands for this one connection: the owner of its unfinished work. That work
     * never settles when the connection's kernel is destroyed, so no other connection may wait on it.
     */
    identity(): object {
        return this.knex.client?.config ?? this.knex;
    }

    /*
     * The name of the database it reaches, for keys of what the process remembers about it
     * (`getSchemaMemory` and other process-wide caches). Two connections with the same settings get
     * the same name, so a connection that replaces another finds what that one learned. One whose
     * database can't be told from its settings (see `DatabaseName`) gets an id of its own.
     */
    key(): string {
        const identity = this.identity();
        const known = DatabaseConnection.keys.get(identity);
        if (known) {
            return known;
        }

        const key = DatabaseName.of(this.knex)?.toString() ?? DatabaseConnection.nextId();
        DatabaseConnection.keys.set(identity, key);
        return key;
    }

    private static nextId(): string {
        DatabaseConnection.unnamed += 1;
        return `db${DatabaseConnection.unnamed}`;
    }
}
