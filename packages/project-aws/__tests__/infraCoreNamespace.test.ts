import { describe, it, expect } from "vitest";
import { TenantStorageAuroraPostgres } from "@webiny/project-extensions-aws/extensions/index.js";
import { Infra } from "~/infra.js";

describe("Infra.Core namespace", () => {
    it("has the Core app's resources under Infra.Core", () => {
        expect(Infra.Core.OpenSearch).toBeDefined();
        expect(Infra.Core.DynamoDb).toBeDefined();
        expect(Infra.Core.DynamoDb.Pitr).toBeDefined();
        expect(Infra.Core.S3Bucket.Versioning).toBeDefined();
        expect(Infra).not.toHaveProperty("DynamoDb");
        expect(Infra).not.toHaveProperty("S3Bucket");
    });

    // The 6.6.0 upgrade renames it in webiny.config.tsx only, and a project can render it from
    // another file.
    it("keeps the released Infra.OpenSearch as another name for Infra.Core.OpenSearch", () => {
        expect(Infra.OpenSearch).toBe(Infra.Core.OpenSearch);
    });

    it("has Infra.Core.AuroraPostgres under Core only, and no RdsProxy or standalone databases", () => {
        expect(Infra.Core.AuroraPostgres).toBeDefined();
        expect(Infra).not.toHaveProperty("AuroraPostgres");
        for (const standalone of ["Postgres", "Pglite", "Sqlite"]) {
            expect(Infra).not.toHaveProperty(standalone);
            expect(Infra.Core).not.toHaveProperty(standalone);
        }
        expect(Infra).not.toHaveProperty("RdsProxy");
        expect(Infra.Core).not.toHaveProperty("RdsProxy");
    });

    it("has the AWS tenant storage under Infra.Core.TenantStorage only", () => {
        expect(Object.keys(Infra.Core.TenantStorage)).toEqual(["AuroraPostgres"]);
        expect(Infra.Core.TenantStorage.AuroraPostgres).toBe(TenantStorageAuroraPostgres);
        expect(Infra).not.toHaveProperty("TenantStorage");
    });
});
