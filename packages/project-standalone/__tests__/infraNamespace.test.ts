import { describe, expect, it } from "vitest";
import { TenantStoragePglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { TenantStoragePostgres } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Infra } from "~/infra.js";

describe("the standalone Infra namespace", () => {
    it("has the main storages under Infra.Core only", () => {
        for (const storage of ["Sqlite", "Postgres", "Pglite"]) {
            expect(Infra.Core).toHaveProperty(storage);
            expect(Infra).not.toHaveProperty(storage);
        }
    });

    it("has the standalone tenant storages under Infra.Core.TenantStorage only", () => {
        expect(Object.keys(Infra.Core.TenantStorage).sort()).toEqual(["Pglite", "Postgres"]);
        expect(Infra.Core.TenantStorage.Postgres).toBe(TenantStoragePostgres);
        expect(Infra.Core.TenantStorage.Pglite).toBe(TenantStoragePglite);
        expect(Infra).not.toHaveProperty("TenantStorage");
    });
});
