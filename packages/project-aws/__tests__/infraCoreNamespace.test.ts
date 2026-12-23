import { describe, it, expect } from "vitest";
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

    it("has Infra.AuroraPostgres at the top level only, and no RdsProxy or AWS Infra.Postgres", () => {
        expect(Infra.AuroraPostgres).toBeDefined();
        expect(Infra).not.toHaveProperty("Postgres");
        expect(Infra).not.toHaveProperty("RdsProxy");
        expect(Infra.Core).not.toHaveProperty("RdsProxy");
        expect(Infra.Core).not.toHaveProperty("AuroraPostgres");
    });
});
