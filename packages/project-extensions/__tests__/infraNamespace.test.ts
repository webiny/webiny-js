import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Infra } from "~/namespaces/infra.js";
import { DiskFileStorage } from "@webiny/project-extensions-standalone/extensions/index.js";
import { S3FileStorage } from "@webiny/project-extensions-standalone/extensions/index.js";

/*
 * `webiny/extensions` exports this `Infra`. The Core app's resources live under `Infra.Core`.
 */
describe("Infra namespace", () => {
    it("exposes the Core app's resources under Infra.Core", () => {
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

    it("exposes the same encryption component under Infra.Crypto and at the top level", () => {
        expect(Infra.Crypto.Encryption).toBe(Infra.Encryption);
    });

    it("exposes one file storage tag per storage under Infra.FileStorage", () => {
        expect(Infra.FileStorage.Disk).toBe(DiskFileStorage);
        expect(Infra.FileStorage.S3).toBe(S3FileStorage);
        expect("S3Storage" in Infra).toBe(false);
    });
});
