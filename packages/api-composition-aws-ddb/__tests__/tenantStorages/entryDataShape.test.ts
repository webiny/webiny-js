import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { Container } from "@webiny/di";
import { CompressionHandler } from "@webiny/utils/exports/api.js";
import { CompressionFeature } from "@webiny/utils/features/compression/feature.js";
import { SQL_SCHEMA_SETUP_EVENT_IDENTIFIER } from "@webiny/api-composition-aws-pg";
import { createAwsDdbApiHandler } from "~/createWebinyApiHandler.js";
import { createCopyProbe } from "../tenantCopy/contract/copyProbe.js";
import { entryShapeProbe } from "./entryShapeProbe.js";
import { createGraphql } from "./pgTenantStorage.js";
import { grantFullAccess } from "./pgTenantStorage.js";
import { INSTALL } from "./pgTenantStorage.js";
import { pgTenantStorages } from "./pgTenantStorage.js";
import { postgresModules } from "./pgTenantStorage.js";
import { startPglite } from "./pgTenantStorage.js";
import { storageProbe } from "./pgTenantStorage.js";
import type { StartedPglite } from "./pgTenantStorage.js";

/*
 * Copying a tenant from DynamoDB to Postgres moves an entry's stored `data` without its model, so it
 * depends on how the two storages' shapes differ. This test holds them to exactly these differences:
 *
 * - `long-text`, `rich-text` and `json` values are compressed on DynamoDB, nested ones too.
 * - The DynamoDB client stores an empty string as `null`.
 * - Postgres keeps `isLatest` and `isPublished` in `data`; DynamoDB has the `L` and `P` items.
 */

const PG = "pg-1";
const ON_DYNAMODB = "shape-ddb";
const ON_POSTGRES = "shape-pg";

type StoredData = Record<string, unknown>;

interface PgRow {
    id: string;
    entry_id: string;
    model_id: string;
    version: number;
    is_latest: boolean;
    is_published: boolean;
    wby_deleted: boolean;
    data: StoredData;
}

interface DdbItem {
    PK: string;
    SK: string;
    data: StoredData;
}

const REVISIONS = [
    "binned#0001",
    "binned#0002",
    "revisions#0001",
    "revisions#0002",
    "revisions#0003",
    "single#0001",
    "unpublished#0001"
];

const container = new Container();
CompressionFeature.register(container);
const compression = container.resolve(CompressionHandler);

const isRecord = (value: unknown): value is StoredData => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const decompressValues = async (value: unknown): Promise<unknown> => {
    if (Array.isArray(value)) {
        return Promise.all(value.map(decompressValues));
    }
    if (!isRecord(value)) {
        return value;
    }
    if (typeof value.compression === "string") {
        const decompressed = await compression.decompress<string>(value);
        return value.isArray ? JSON.parse(decompressed) : decompressed;
    }
    const entries = Object.entries(value).map(async ([key, item]) => {
        return [key, await decompressValues(item)] as const;
    });
    return Object.fromEntries(await Promise.all(entries));
};

const emptyStringsToNull = (value: unknown): unknown => {
    return JSON.parse(JSON.stringify(value), (_key, item) => (item === "" ? null : item));
};

describe("the stored data of an entry on DynamoDB and on Postgres", () => {
    let pglite: StartedPglite;
    let rows: Map<string, PgRow>;
    let copiedRows: Map<string, PgRow>;
    let items: DdbItem[];

    const revisionItem = (id: string): DdbItem => {
        return items.find(item => item.SK.startsWith("REV#") && item.data.id === id)!;
    };
    /* The `L` or `P` item of the entry this revision belongs to. */
    const pointerItem = (id: string, SK: "L" | "P"): DdbItem | undefined => {
        const { PK } = revisionItem(id);
        return items.find(item => item.PK === PK && item.SK === SK);
    };

    // The DynamoDB table exists only while a test runs, so the first test's setup writes and reads it.
    beforeEach(async () => {
        if (pglite) {
            return;
        }
        vi.useFakeTimers({ toFake: ["Date"] });

        pglite = await startPglite();
        const handler = createAwsDdbApiHandler({
            extensions: () =>
                [
                    ...postgresModules,
                    grantFullAccess,
                    storageProbe,
                    entryShapeProbe,
                    createCopyProbe()
                ] as never,
            documentClient: getDocumentClient(),
            tenantStorages: pgTenantStorages({ [PG]: pglite })
        });
        const graphql = createGraphql(handler);

        await handler({ [SQL_SCHEMA_SETUP_EVENT_IDENTIFIER]: {} });
        await graphql("root", INSTALL, { installationInput: [] });
        const createTenant = `mutation Create($id: String!, $storage: String) {
            createStorageTenant(id: $id, storage: $storage)
        }`;
        await graphql("root", createTenant, { id: ON_DYNAMODB });
        await graphql("root", createTenant, { id: ON_POSTGRES, storage: PG });
        await graphql(ON_DYNAMODB, "mutation { writeShapeEntries }");
        await graphql(ON_POSTGRES, "mutation { writeShapeEntries }");

        const scanned = await getDocumentClient().scan({
            TableName: process.env.DB_TABLE as string
        });
        items = (scanned.Items as DdbItem[]).filter(({ PK, data }) => {
            return PK.startsWith(`T#${ON_DYNAMODB}#CMS#CME#`) && data.modelId === "article";
        });

        const copy = `mutation Copy($args: JSON!) { copyProbe(action: "copy", args: $args) }`;
        await graphql("root", copy, {
            args: { tenant: ON_DYNAMODB, source: "default", target: PG }
        });

        const knex = pglite.createKnex();
        const readRows = async (tenant: string) => {
            const stored: PgRow[] = await knex("webiny_cms_entries").where({
                tenant,
                model_id: "article"
            });
            return new Map(stored.map(row => [row.id, row]));
        };
        rows = await readRows(ON_POSTGRES);
        copiedRows = await readRows(ON_DYNAMODB);
    });

    afterAll(async () => {
        vi.useRealTimers();
        await pglite.stop();
    });

    it("has the same revisions on both", () => {
        const revisions = items.filter(item => item.SK.startsWith("REV#"));
        expect(revisions.map(item => item.data.id).sort()).toEqual(REVISIONS);
        expect(Array.from(rows.keys()).sort()).toEqual(REVISIONS);
    });

    it.each(REVISIONS)("differs for %s only in the ways listed above", async id => {
        const { isLatest, isPublished, ...onPostgres } = rows.get(id)!.data;
        const onDynamoDb = revisionItem(id).data;

        expect(emptyStringsToNull(onPostgres)).toEqual({
            ...onDynamoDb,
            tenant: ON_POSTGRES,
            values: await decompressValues(onDynamoDb.values)
        });
        expect(onDynamoDb).not.toHaveProperty("isLatest");
        expect(onDynamoDb).not.toHaveProperty("isPublished");
        expect({ isLatest, isPublished }).toEqual({
            isLatest: pointerItem(id, "L")?.data.id === id,
            isPublished: pointerItem(id, "P")?.data.id === id
        });
    });

    it.each(REVISIONS)("copies %s to the row that Postgres itself would write", id => {
        const { data, ...columns } = rows.get(id)!;

        expect(copiedRows.get(id)).toEqual({
            ...columns,
            tenant: ON_DYNAMODB,
            data: { ...(emptyStringsToNull(data) as StoredData), tenant: ON_DYNAMODB }
        });
    });

    it("compresses these values on DynamoDB, and none on Postgres", () => {
        const compressed = { compression: "gzip", value: expect.any(String) };

        expect(revisionItem("single#0001").data.values).toMatchObject({
            "long-text@body": compressed,
            "long-text@bodies": { ...compressed, isArray: true },
            "json@config": compressed,
            "rich-text@content": compressed,
            "rich-text@contents": compressed,
            "object@addresses": [{ "long-text@notes": compressed }, {}],
            "dynamicZone@sections": [{ "long-text@notes": compressed }]
        });
        expect(rows.get("single#0001")!.data.values).toMatchObject({
            "long-text@body": "A longer text",
            "long-text@bodies": ["First text", "Second text"],
            "json@config": { theme: "dark", sizes: [1, 2] },
            "object@addresses": [{ "long-text@notes": "Nested text" }, {}],
            "dynamicZone@sections": [{ "long-text@notes": "Nested text" }]
        });
    });

    it.each(REVISIONS)("gives the columns of %s on Postgres", id => {
        const { data: _, ...columns } = rows.get(id)!;
        const { data } = revisionItem(id);

        expect(columns).toMatchObject({
            id: data.id,
            entry_id: data.entryId,
            model_id: data.modelId,
            version: data.version,
            is_latest: pointerItem(id, "L")?.data.id === id,
            is_published: pointerItem(id, "P")?.data.id === id,
            wby_deleted: Boolean(data.wbyDeleted)
        });
    });

    it("keeps nothing in the DynamoDB pointer items that the revisions don't have", () => {
        const pointers = items.filter(item => !item.SK.startsWith("REV#"));

        expect(pointers).toHaveLength(6);
        for (const pointer of pointers) {
            expect(pointer.data).toEqual(revisionItem(pointer.data.id as string).data);
        }
    });
});
