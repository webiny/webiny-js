import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import knexLib from "knex";
import type { Knex } from "knex";
import { Container } from "@webiny/feature/api";
import { SqlConnectionFeature } from "~/connection/index.js";
import { isSqlScope } from "~/scopeStorage/index.js";

describe("isSqlScope", () => {
    let knex: Knex | undefined;

    afterEach(async () => {
        await knex?.destroy();
        knex = undefined;
    });

    it("is false for a container with no SQL connection (a scope on DynamoDB)", () => {
        expect(isSqlScope(new Container())).toBe(false);
    });

    it("is true for a container with a SQL connection of any dialect, and for its child scopes", () => {
        knex = knexLib({
            client: "better-sqlite3",
            connection: { filename: ":memory:" },
            useNullAsDefault: true
        });
        const sqlite = new Container();
        SqlConnectionFeature.register(sqlite, { knex, dialect: "sqlite" });
        const postgres = new Container();
        SqlConnectionFeature.register(postgres, { knex, dialect: "postgres" });

        expect(isSqlScope(sqlite)).toBe(true);
        expect(isSqlScope(postgres)).toBe(true);
        expect(isSqlScope(sqlite.createChildContainer())).toBe(true);
    });
});
