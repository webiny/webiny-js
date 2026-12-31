import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import createKnex from "knex";
import type { Knex } from "knex";
import { DatabaseConnection } from "~/index.js";

const PASSWORD = "s3cret-pw";

const CONNECTION = {
    host: "db.local",
    port: 5432,
    user: "webiny",
    password: PASSWORD,
    database: "webiny"
};

describe("DatabaseConnection", () => {
    const connections: Knex[] = [];

    // Building a connection doesn't connect.
    const connect = (config: Knex.Config): Knex => {
        const knex = createKnex({ client: "pg", ...config });
        connections.push(knex);
        return knex;
    };

    const keyOf = (connection: Knex.PgConnectionConfig, searchPath?: string): string => {
        return DatabaseConnection.from(connect({ connection, searchPath })).key();
    };

    afterEach(async () => {
        await Promise.all(connections.splice(0).map(knex => knex.destroy()));
    });

    it("gives two connections to one database and schema the same name", () => {
        expect(keyOf(CONNECTION)).toBe(keyOf({ ...CONNECTION }));
        expect(keyOf(CONNECTION, "app")).toBe(keyOf(CONNECTION, "app"));
    });

    it("gives a connection string the name of the same settings given one by one", () => {
        const url = `postgres://webiny:${PASSWORD}@db.local:5432/webiny`;

        expect(keyOf({ connectionString: url })).toBe(keyOf(CONNECTION));
        expect(DatabaseConnection.from(connect({ connection: url })).key()).toBe(keyOf(CONNECTION));
    });

    it.each([
        ["host", { host: "other.local" }],
        ["port", { port: 6432 }],
        ["database", { database: "other" }],
        // A shared pooler can pick the database by the user or the options.
        ["user", { user: "webiny.other" }],
        ["options", { options: "-c search_path=other" }]
    ])("gives connections that differ in %s different names", (_, difference) => {
        expect(keyOf({ ...CONNECTION, ...difference })).not.toBe(keyOf(CONNECTION));
        expect(keyOf({ ...CONNECTION, ...difference }, "app")).not.toBe(keyOf(CONNECTION, "app"));
    });

    it("gives connections with another search path different names", () => {
        expect(keyOf(CONNECTION, "app")).not.toBe(keyOf(CONNECTION, "other"));
        expect(keyOf(CONNECTION, "app")).not.toBe(keyOf(CONNECTION));
    });

    it("never puts the password in the name, and ignores that it changed", () => {
        const rotated = { ...CONNECTION, password: "rotated-pw" };

        expect(keyOf(CONNECTION)).not.toContain(PASSWORD);
        expect(keyOf({ connectionString: `postgres://u:${PASSWORD}@h/db` })).not.toContain(
            PASSWORD
        );
        expect(keyOf(rotated)).toBe(keyOf(CONNECTION));
    });

    it("gives a transaction its connection's name", async () => {
        const knex = connect({
            client: "better-sqlite3",
            connection: { filename: ":memory:" },
            useNullAsDefault: true
        });

        const key = await knex.transaction(async trx => DatabaseConnection.from(trx).key());

        expect(key).toBe(DatabaseConnection.from(knex).key());
    });

    it("tells two connections to one database apart, but not a transaction from its connection", async () => {
        const [first, second] = [
            connect({ connection: CONNECTION }),
            connect({ connection: CONNECTION })
        ];
        const identityOf = (knex: Knex) => DatabaseConnection.from(knex).identity();

        expect(identityOf(first)).toBe(identityOf(first));
        expect(identityOf(first)).not.toBe(identityOf(second));

        const sqlite = connect({
            client: "better-sqlite3",
            connection: { filename: ":memory:" },
            useNullAsDefault: true
        });
        const inTransaction = await sqlite.transaction(async trx => identityOf(trx));
        expect(inTransaction).toBe(identityOf(sqlite));
    });

    it("gives connections whose database it can't tell a name of their own", () => {
        const memory = () => {
            return connect({
                client: "better-sqlite3",
                connection: { filename: ":memory:" },
                useNullAsDefault: true
            });
        };
        const lazy = () => connect({ connection: () => CONNECTION });
        const empty = () => connect({ connection: {} });

        for (const create of [memory, lazy, empty]) {
            const knex = create();
            expect(DatabaseConnection.from(knex).key()).toBe(DatabaseConnection.from(knex).key());
            expect(DatabaseConnection.from(knex).key()).not.toBe(
                DatabaseConnection.from(create()).key()
            );
        }
    });
});
