import { afterEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import knexLib, { type Knex } from "knex";
import { TableManager } from "~/TableManager.js";
import { createStorageOperations } from "~/tenancy/index.js";
import { TenantPath } from "@webiny/api-core/features/tenancy/shared/TenantPath.js";

const createKnex = (): Knex => {
    return knexLib({
        client: "better-sqlite3",
        connection: { filename: ":memory:" },
        useNullAsDefault: true
    });
};

const tenantData = (id: string, parent: string | null) => {
    return {
        id,
        name: id,
        description: "",
        status: "enabled",
        isInstalled: true,
        settings: {},
        tags: [],
        parent,
        createdOn: `2025-01-01T00:00:0${id.length}.000Z`,
        savedOn: "2025-01-01T00:00:00.000Z"
    };
};

/*
 * A local dev database created before tenants had a path has the tenants table without the column.
 * The table is brought up to date on first use (or at schema setup), and its rows get their paths.
 */
describe("SQL tenants table created before tenant paths", () => {
    let knex: Knex | undefined;

    afterEach(async () => {
        await knex?.destroy();
        knex = undefined;
    });

    it("gets the path column, and its tenants their paths", async () => {
        knex = createKnex();
        await knex.schema.createTable("webiny_core_tenants", table => {
            table.text("id").primary().notNullable();
            table.text("parent");
            table.text("createdOn").notNullable();
            table.text("data").notNullable();
            table.index(["parent"]);
        });
        for (const tenant of [tenantData("root", null), tenantData("acme", "root")]) {
            await knex("webiny_core_tenants").insert({
                id: tenant.id,
                parent: tenant.parent,
                createdOn: tenant.createdOn,
                data: JSON.stringify(tenant)
            });
        }

        const storage = createStorageOperations({ knex, tableManager: new TableManager(knex) });

        expect(await knex.schema.hasColumn("webiny_core_tenants", "path")).toBe(false);

        expect(
            (
                await storage.listTenants({
                    parent: { id: "root", path: TenantPath.root() },
                    descendants: true
                })
            ).map(tenant => tenant.id)
        ).toEqual(["acme"]);
        expect(await knex("webiny_core_tenants").select("id", "path").orderBy("id")).toEqual([
            { id: "acme", path: "root/acme" },
            { id: "root", path: "root" }
        ]);
    });

    it("fills in the paths an interrupted upgrade left out", async () => {
        knex = createKnex();
        /* The column was added, then the process died part-way through the rows. */
        await knex.schema.createTable("webiny_core_tenants", table => {
            table.text("id").primary().notNullable();
            table.text("parent");
            table.text("path");
            table.text("createdOn").notNullable();
            table.text("data").notNullable();
            table.index(["parent"]);
        });
        const rows = [
            { tenant: tenantData("root", null), path: "root" },
            { tenant: tenantData("acme", "root"), path: "root/acme" },
            { tenant: tenantData("bravo", "root"), path: null }
        ];
        for (const { tenant, path } of rows) {
            await knex("webiny_core_tenants").insert({
                id: tenant.id,
                parent: tenant.parent,
                path,
                createdOn: tenant.createdOn,
                data: JSON.stringify(tenant)
            });
        }

        const storage = createStorageOperations({ knex, tableManager: new TableManager(knex) });

        expect(
            (
                await storage.listTenants({
                    parent: { id: "root", path: TenantPath.root() },
                    descendants: true
                })
            ).map(tenant => tenant.id)
        ).toEqual(["acme", "bravo"]);
        expect(await knex("webiny_core_tenants").select("id", "path").orderBy("id")).toEqual([
            { id: "acme", path: "root/acme" },
            { id: "bravo", path: "root/bravo" },
            { id: "root", path: "root" }
        ]);
    });
});
