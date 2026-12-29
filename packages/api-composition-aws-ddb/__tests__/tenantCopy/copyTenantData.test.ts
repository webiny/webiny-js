import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { TenantCopier } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import type { CopyBackend } from "./contract/CopyBackend.js";
import { CopyDriver } from "./contract/CopyDriver.js";
import { describeDataCopyContract } from "./contract/describeDataCopyContract.js";
import { apiKey } from "./contract/tenantData.js";
import { role } from "./contract/tenantData.js";
import { user } from "./contract/tenantData.js";
import { startCopyBackend } from "./startCopyBackend.js";

describeDataCopyContract("DynamoDB to Postgres", startCopyBackend);

describe("copying what only DynamoDB can have", () => {
    const tenant = "moved";
    let backend: CopyBackend;
    let driver: CopyDriver;

    beforeEach(async () => {
        backend = await startCopyBackend();
        driver = new CopyDriver(backend, tenant);
        await driver.run("createTenant", { tenant, storage: backend.source });
        await driver.run("writeData", { tenant });
    });

    afterEach(async () => {
        await backend.close();
    });

    const store = (type: string, record: object) => {
        return driver.run("storeRecord", { tenant, type, record });
    };

    const getCopyError = async (): Promise<string> => {
        const error: Error = await driver.copy({ batchSize: 1 }).then(
            () => new Error("It was copied."),
            error => error
        );
        return error.message.replaceAll("\\", "");
    };

    it("stops before it changes anything when a slug, an email or a token isn't unique", async () => {
        await driver.copy();
        const countRoles = async () => {
            const rows = await backend.knex("webiny_core_roles").where({ tenant });
            return rows.length;
        };
        const roles = await countRoles();

        await store("role", role("second-editor", "editor"));
        expect(await getCopyError()).toContain(
            `2 of the roles have the same slug "editor": "editor", "second-editor"`
        );
        await store("role", role("second-editor", "unique"));

        await store("user", user("ann-again", "ann@example.com"));
        expect(await getCopyError()).toContain(
            `2 of the users have the same email "ann@example.com": "ann-again", "moved-ann"`
        );
        await store("user", user("ann-again", "ann-again@example.com"));

        await store("apiKey", apiKey("second-site", "wat_site"));
        const error = await getCopyError();
        expect(error).toContain(`2 of the API keys have the same token: "second-site", "site"`);
        expect(error).not.toContain("wat_site");
        await store("apiKey", { ...apiKey("second-site", "wat_second"), slug: undefined });
        expect(await getCopyError()).toContain(`one of the API keys has no slug: "second-site"`);

        expect(await countRoles()).toBe(roles);
        await store("apiKey", apiKey("second-site", "wat_second"));
        await driver.copy();
        expect(await countRoles()).toBe(roles + 1);
    });

    it("isn't finished when a slug, an email or a token was used twice during the copy", async () => {
        const { checkpoint } = await driver.copyUntil(({ checkpoint }) => {
            return checkpoint.stage === "report";
        });
        await store("role", role("second-editor", "editor"));
        await store("apiKey", apiKey("second-site", "wat_site"));
        await store("user", user("third", "carl@example.com"));
        await store("user", user("fourth", "carl@example.com"));

        const error: Error = await driver.copy({ from: checkpoint }).then(
            () => new Error("It was copied."),
            error => error
        );
        const message = error.message.replaceAll("\\", "");
        expect(message).toContain("because of a change made during the copy");
        expect(message).toContain(
            `one of the API keys has the token of another record on the new storage: "second-site"`
        );
        expect(message).toContain(
            `one of the roles has the slug of another record on the new storage: "second-editor"`
        );
        expect(message).toMatch(
            /one of the users has the email of another record on the new storage: "(third|fourth)"/
        );
        expect(message).not.toContain("wat_site");
        // Also when the task crashed right after it found them.
        const again = driver.copy({ from: checkpoint });
        await expect(again).rejects.toThrow("because of a change made during the copy");
    });

    it("saves its place while it scans a large table for key-value records", async () => {
        const db = getDocumentClient();
        const TableName = process.env.DB_TABLE;
        // More than one page in every segment of the scan, all of another tenant.
        const data = { filler: "x".repeat(390_000) };
        await Promise.all(
            Array.from({ length: 60 }, (_, index) => {
                const Item = { PK: `T#other#FILLER#${index}`, SK: "A", TYPE: "custom", data };
                return db.put({ TableName, Item });
            })
        );

        const places = new Set<string | null | undefined>();
        const { checkpoint } = await driver.copyUntil(({ checkpoint }) => {
            if (
                checkpoint.stage === "copy" &&
                checkpoint.place?.mergeGroupId.includes("keyValues")
            ) {
                places.add(checkpoint.place.shard?.cursor);
            }
            return checkpoint.stage === "verify";
        });
        expect(places.size).toBeGreaterThan(1);

        const { report } = await driver.copy({ from: checkpoint });
        expect(report?.counts["core/keyValues"]).toEqual({ "core/keyValues": 7 });
        const read = (storage: string) => driver.run("readData", { tenant, storage });
        expect(await read(backend.target)).toEqual(await read(backend.source));
    });

    it("reports the records that no step recognised, and still finishes", async () => {
        await driver.run("write", { tenant });
        const put = (PK: string, SK: string) => {
            const Item = { PK, SK, GSI_TENANT: tenant, TYPE: "custom", data: {} };
            return getDocumentClient().put({ TableName: process.env.DB_TABLE, Item });
        };
        await put(`T#${tenant}#ORDER#1`, "A");
        await put(`T#${tenant}#ORDER#1`, "B");
        // Damaged: it has a revision, and no item for its latest one.
        await put(`T#${tenant}#CMS#CME#damaged`, "REV#0001");
        // Known, and left behind.
        await put("WS#CONNECTIONS", "connection");
        await put(`T#${tenant}#FLP#folder`, "A");

        const { report } = await driver.copy();
        expect(report?.unrecognised.count).toBe(3);
        expect(report?.unrecognised.examples.sort()).toEqual([
            "T#moved#CMS#CME#damaged / REV#0001",
            "T#moved#ORDER#1 / A",
            "T#moved#ORDER#1 / B"
        ]);
    });

    it("saves its place while it looks for them in a large index", async () => {
        const TableName = process.env.DB_TABLE;
        // More than one page of keys. Known, except for the last one.
        const keys = Array.from({ length: 500 }, (_, index) => {
            return { PK: `T#${tenant}#FLP#${index}-${"x".repeat(1900)}`, SK: "y".repeat(1000) };
        });
        keys.push({ PK: `T#${tenant}#ORDER#1`, SK: "A" });
        const db = getDocumentClient();
        await Promise.all(
            keys.map(key => db.put({ TableName, Item: { ...key, GSI_TENANT: tenant } }))
        );

        const places = new Set<string | null>();
        const args = { batchSize: 50 };
        let result: TenantCopier.RunResult = await driver.copyUntil(({ checkpoint }) => {
            return checkpoint.stage === "report";
        }, args);
        while (result.checkpoint?.stage === "report") {
            places.add(result.checkpoint.place.after);
            result = await driver.copy({ ...args, batches: 1, from: result.checkpoint });
        }
        expect(places.size).toBeGreaterThan(1);
        result = await driver.copy({ from: result.checkpoint });
        expect(result.report?.unrecognised).toEqual({
            count: 1,
            examples: ["T#moved#ORDER#1 / A"]
        });
    });
});
