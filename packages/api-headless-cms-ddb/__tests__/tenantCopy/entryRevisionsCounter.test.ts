import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { DynamoDBDocument } from "@webiny/aws-sdk/client-dynamodb/index.js";
import { EntryRevisionsCounter } from "~/features/tenantCopy/EntryRevisionsCounter.js";

interface Item {
    PK: string;
    SK: string;
    data: { modelId: string; expiresAt?: number | null };
}

/* The index and the lookups answer with this many at a time. */
const KEYS_PER_ANSWER = 2;
const NOW = new Date("2026-01-02T03:04:05.000Z");
const PAST = NOW.getTime() / 1000 - 60;

describe("EntryRevisionsCounter", () => {
    let items: Item[];

    const add = (id: string, SK: string, modelId = "article", expiresAt: number | null = null) => {
        items.push({ PK: `T#moved#CMS#CME#${id}`, SK, data: { modelId, expiresAt } });
    };

    const client = {
        query: async ({ IndexName, ExclusiveStartKey, ExpressionAttributeValues }: any) => {
            if (!IndexName) {
                return { Items: items.filter(({ PK }) => PK === ExpressionAttributeValues[":pk"]) };
            }
            const isStart = ({ PK, SK }: Item) => {
                return PK === ExclusiveStartKey?.PK && SK === ExclusiveStartKey?.SK;
            };
            const start = items.findIndex(isStart) + 1;
            const page = items.slice(start, start + KEYS_PER_ANSWER);
            const last = page[page.length - 1];
            return {
                Items: page.map(({ PK, SK }) => ({ PK, SK })),
                LastEvaluatedKey:
                    last && last !== items.at(-1) ? { PK: last.PK, SK: last.SK } : undefined
            };
        },
        batchGet: async ({ RequestItems }: any) => {
            // Only the first one is processed.
            const [key, ...rest] = RequestItems.table.Keys;
            const found = items.filter(({ PK, SK }) => PK === key.PK && SK === key.SK);
            return {
                Responses: { table: found },
                UnprocessedKeys: rest.length > 0 ? { table: { Keys: rest } } : {}
            };
        }
    } as unknown as DynamoDBDocument;

    /* A new process for every page: nothing but the cursor is kept. */
    const count = async () => {
        const total: Record<string, number> = {};
        let after: string | null = null;
        let pages = 0;
        do {
            const counter = new EntryRevisionsCounter({
                client,
                tableName: "table",
                tenant: "moved"
            });
            const page: Awaited<ReturnType<typeof counter.countPage>> = await counter.countPage(
                after,
                NOW
            );
            for (const [modelId, revisions] of Object.entries(page.counts)) {
                total[modelId] = (total[modelId] ?? 0) + revisions;
            }
            after = page.next;
            pages++;
        } while (after !== null);
        return { total, pages };
    };

    beforeEach(() => {
        items = [];
    });

    it("counts entries whose items are on different pages, once per revision", async () => {
        add("one", "REV#0001");
        add("two", "REV#0001", "page");
        add("one", "REV#0002");
        add("two", "L", "page");
        add("one", "P");
        add("one", "L");
        add("one", "REV#0003");
        expect(await count()).toEqual({ total: { article: 3, page: 1 }, pages: 4 });
    });

    it("leaves out what isn't copied", async () => {
        add("damaged", "REV#0001");
        add("task", "REV#0001", "wbyTask");
        add("task", "L", "wbyTask");
        items.push({ PK: "T#moved#ORDER#1", SK: "REV#0001", data: { modelId: "order" } });
        add("expired", "REV#0001", "article", PAST);
        add("expired", "REV#0002", "article", PAST);
        add("expired", "L", "article", PAST);
        expect((await count()).total).toEqual({});
    });

    it("counts all revisions while one of them is live", async () => {
        add("first-is-live", "REV#0001");
        add("first-is-live", "REV#0002", "article", PAST);
        add("first-is-live", "L", "article", PAST);
        expect((await count()).total).toEqual({ article: 2 });
    });
});
