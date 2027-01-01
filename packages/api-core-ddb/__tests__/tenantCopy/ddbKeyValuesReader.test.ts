import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/feature/api";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { TenantDataReader } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { DynamoDBClient } from "@webiny/db-dynamodb";
import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { DdbKeyValuesReader } from "~/tenantCopy/DdbKeyValuesReader.js";

interface Item {
    PK: string;
    SK: string;
    data: { key: string; value: unknown; scope: string };
}

interface ScanParams {
    Segment: number;
    TotalSegments: number;
    ExclusiveStartKey?: { PK: string };
}

/* The scan reads this many items per page and segment, and then filters them. */
const SCANNED_AT_ONCE = 2;

describe("DdbKeyValuesReader", () => {
    let items: Item[];
    let scans: number;

    const keyValue = (scope: string, key: string): Item => {
        return { PK: `KV#${scope}:${key}`, SK: "A", data: { key, value: key, scope } };
    };

    const scan = async ({ Segment, TotalSegments, ExclusiveStartKey }: ScanParams) => {
        scans++;
        const segment = items.filter((_, index) => index % TotalSegments === Segment);
        const start = segment.findIndex(({ PK }) => PK === ExclusiveStartKey?.PK) + 1;
        const page = segment.slice(start, start + SCANNED_AT_ONCE);
        const last = page[page.length - 1];
        return {
            Items: page.filter(item => item.data.scope === "moved"),
            LastEvaluatedKey:
                last && last !== segment.at(-1) ? { PK: last.PK, SK: last.SK } : undefined
        };
    };

    /* A new process every time: nothing but the cursor is kept. */
    const createReader = () => {
        const container = new Container();
        const client = getDocumentClient();
        vi.spyOn(client, "scan").mockImplementation(scan as never);
        container.registerInstance(DynamoDBClient, { client });
        container.registerInstance(ScopeTenant, { getId: () => "moved" } as ScopeTenant.Interface);
        container.register(DdbKeyValuesReader);
        return container.resolve(TenantDataReader);
    };
    const read = (after: string | null) => {
        return createReader().read({ after, limit: 50, maxBytes: Infinity, now: new Date() });
    };

    beforeEach(() => {
        process.env.DB_TABLE = "table";
        scans = 0;
        items = Array.from({ length: 100 }, (_, index) => {
            return keyValue(index % 9 === 0 ? "moved" : "other", `key-${index}`);
        });
    });

    it("scans the table once for all pages, in any process", async () => {
        const keys: string[] = [];
        let after: string | null = null;
        do {
            const page: TenantDataReader.Page<any> = await read(after);
            keys.push(...page.records.map(record => record.data.key));
            after = page.next;
        } while (after !== null);

        const own = items.filter(item => item.data.scope === "moved").map(item => item.data.key);
        expect(keys.sort()).toEqual(own.sort());
        // 4 segments of 13 items and 4 of 12.
        expect(scans).toBe(4 * 7 + 4 * 6);
    });

    it("doesn't scan the table only to count", async () => {
        const counted = await createReader().count!({ after: null, now: new Date() });

        expect(counted).toEqual({ count: null, next: null });
        expect(scans).toBe(0);
    });

    it("continues after any record", async () => {
        items = items.map(item => keyValue("moved", item.data.key));
        const readAll = async (from: string | null) => {
            const cursors: string[] = [];
            const keys: string[] = [];
            let after = from;
            do {
                const page: TenantDataReader.Page<any> = await read(after);
                cursors.push(...page.records.map(record => record.cursor));
                keys.push(...page.records.map(record => record.data.key));
                after = page.next;
            } while (after !== null);
            return { cursors, keys };
        };

        const all = await readAll(null);
        expect(new Set(all.cursors).size).toBe(100);
        for (const [index, cursor] of all.cursors.entries()) {
            const rest = await readAll(cursor);
            expect(rest.keys.sort()).toEqual(all.keys.slice(index + 1).sort());
        }
    });

    it("can answer with no records before the last page", async () => {
        items = items.map(item => keyValue("other", item.data.key));
        const page = await read(null);
        expect(page.records).toEqual([]);
        expect(page.next).not.toBeNull();
    });
});
