import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import knexLib from "knex";
import type { Knex } from "knex";
import { Container } from "@webiny/feature/api";
import { registerExtensions } from "@webiny/handler";
import { registerSQLCore } from "~/index.js";
import { SqlConnectionFeature } from "~/connection/index.js";
import { SqlDialect } from "~/feature/SqlDialect/index.js";
import { isPostgresScope } from "~/scopeStorage/index.js";

/*
 * The helper reads the `SqlDialect` the storage registered, never the driver. Every connection here
 * is the same SQLite one, so only the registered dialect can tell the scopes apart.
 */
describe("isPostgresScope", () => {
    let knex: Knex | undefined;

    const createKnex = (): Knex => {
        knex = knexLib({
            client: "better-sqlite3",
            connection: { filename: ":memory:" },
            useNullAsDefault: true
        });
        return knex;
    };

    afterEach(async () => {
        await knex?.destroy();
        knex = undefined;
    });

    it("is false for a container with no SQL connection (a scope on DynamoDB)", () => {
        expect(isPostgresScope(new Container())).toBe(false);
    });

    it("follows the dialect registered with the connection", () => {
        const connection = createKnex();
        const postgres = new Container();
        SqlConnectionFeature.register(postgres, { knex: connection, dialect: "postgres" });
        const sqlite = new Container();
        SqlConnectionFeature.register(sqlite, { knex: connection, dialect: "sqlite" });

        expect(postgres.resolve(SqlDialect).name).toBe("postgres");
        expect(isPostgresScope(postgres)).toBe(true);
        expect(isPostgresScope(sqlite)).toBe(false);
    });

    it("follows the dialect given to registerSQLCore", async () => {
        const connection = createKnex();
        const postgres = new Container();
        await registerExtensions(
            postgres,
            registerSQLCore({ knex: connection, dialect: "postgres" })
        );
        const sqlite = new Container();
        await registerExtensions(sqlite, registerSQLCore({ knex: connection, dialect: "sqlite" }));

        expect(isPostgresScope(postgres)).toBe(true);
        expect(isPostgresScope(sqlite)).toBe(false);
    });

    it("reads the scope's own storage over the root's default storage, both ways", () => {
        const connection = createKnex();

        // A SQLite default with a scope on an extra Postgres storage.
        const sqliteRoot = new Container();
        SqlConnectionFeature.register(sqliteRoot, { knex: connection, dialect: "sqlite" });
        const postgresScope = sqliteRoot.createChildContainer();
        SqlConnectionFeature.register(postgresScope, { knex: connection, dialect: "postgres" });
        expect(isPostgresScope(sqliteRoot)).toBe(false);
        expect(isPostgresScope(postgresScope)).toBe(true);
        // A scope on the default storage registers no connection of its own.
        expect(isPostgresScope(sqliteRoot.createChildContainer())).toBe(false);

        // A Postgres default with a scope on an extra SQLite storage.
        const postgresRoot = new Container();
        SqlConnectionFeature.register(postgresRoot, { knex: connection, dialect: "postgres" });
        const sqliteScope = postgresRoot.createChildContainer();
        SqlConnectionFeature.register(sqliteScope, { knex: connection, dialect: "sqlite" });
        expect(isPostgresScope(postgresRoot.createChildContainer())).toBe(true);
        expect(isPostgresScope(sqliteScope)).toBe(false);
    });
});
