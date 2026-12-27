import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/feature/api";
import { ScopeTenant } from "@webiny/api-core/features/tenancy/ScopeTenant/index.js";
import { UnrecognisedRecordsFinder } from "@webiny/api-core/features/tenancy/TenantCopy/index.js";
import { DynamoDBClient } from "@webiny/db-dynamodb";
import { KnownPartitions } from "@webiny/db-dynamodb";
import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { DdbUnrecognisedRecordsFinder } from "~/tenantCopy/DdbUnrecognisedRecordsFinder.js";

interface Key {
    PK: string;
    SK: string;
}

const TABLE = "table";
/* A lookup answers with this many items, and leaves the rest unprocessed. */
const ITEMS_PER_LOOKUP = 3;

describe("DdbUnrecognisedRecordsFinder", () => {
    let items: Key[];
    /* The index answers with this many keys per page. */
    let keysPerPage: number;
    /* How many keys each lookup asked for. */
    let lookups: number[];

    const isSame = (a: Key, b: Key) => a.PK === b.PK && a.SK === b.SK;

    const query = async ({ ExclusiveStartKey }: { ExclusiveStartKey?: Key }) => {
        const last = ExclusiveStartKey && items.findIndex(item => isSame(item, ExclusiveStartKey));
        const start = last === undefined ? 0 : last + 1;
        const page = items.slice(start, start + keysPerPage);
        const hasMore = start + keysPerPage < items.length;
        return { Items: page, LastEvaluatedKey: hasMore ? page.at(-1) : undefined };
    };

    const batchGet = async (params: { RequestItems: Record<string, { Keys: Key[] }> }) => {
        const keys = params.RequestItems[TABLE].Keys;
        lookups.push(keys.length);
        const processed = keys.slice(0, ITEMS_PER_LOOKUP);
        const rest = keys.slice(ITEMS_PER_LOOKUP);
        return {
            Responses: {
                [TABLE]: processed.filter(key => items.some(item => isSame(item, key)))
            },
            UnprocessedKeys: rest.length > 0 ? { [TABLE]: { Keys: rest } } : {}
        };
    };

    /* A new process every time: nothing but the cursor is kept. */
    const findPage = (after: string | null) => {
        const container = new Container();
        const client = getDocumentClient();
        vi.spyOn(client, "query").mockImplementation(query as never);
        vi.spyOn(client, "batchGet").mockImplementation(batchGet as never);
        container.registerInstance(DynamoDBClient, { client });
        container.registerInstance(ScopeTenant, { getId: () => "moved" } as ScopeTenant.Interface);
        container.registerInstance(KnownPartitions, { has: (_, key) => key.startsWith("role") });
        container.registerInstance(KnownPartitions, {
            has: (_, key) => key.startsWith("entry"),
            getMainSortKey: () => "L"
        });
        container.register(DdbUnrecognisedRecordsFinder);
        return container.resolve(UnrecognisedRecordsFinder).find(after);
    };

    const findAll = async () => {
        const keys: string[] = [];
        let pages = 0;
        let after: string | null = null;
        do {
            const page: UnrecognisedRecordsFinder.Page = await findPage(after);
            keys.push(...page.keys);
            pages++;
            after = page.next;
        } while (after !== null);
        return { keys, pages };
    };

    beforeEach(() => {
        process.env.DB_TABLE = TABLE;
        lookups = [];
        keysPerPage = 2;
    });

    it("knows an entry whose latest item is on another page, before or after", async () => {
        items = [
            { PK: "entry-1", SK: "L" },
            { PK: "entry-2", SK: "REV#0001" },
            { PK: "role-1", SK: "A" },
            { PK: "entry-1", SK: "REV#0001" },
            { PK: "entry-2", SK: "L" }
        ];
        expect(await findAll()).toEqual({ keys: [], pages: 3 });
    });

    it("finds every item nobody knows, and the entries without a latest item", async () => {
        items = [
            { PK: "order-1", SK: "A" },
            { PK: "damaged", SK: "A" },
            { PK: "entry-1", SK: "REV#0001" },
            { PK: "role-1", SK: "A" },
            { PK: "order-1", SK: "B" },
            { PK: "entry-1", SK: "REV#0002" }
        ];
        expect((await findAll()).keys).toEqual([
            "order-1 / A",
            "damaged / A",
            "entry-1 / REV#0001",
            "order-1 / B",
            "entry-1 / REV#0002"
        ]);
    });

    it("looks up at most 100 entries at once, and repeats what DynamoDB left out", async () => {
        const revisions = Array.from({ length: 105 }, (_, index) => {
            return { PK: `entry-${index}`, SK: "REV#0001" };
        });
        const latest = revisions.slice(0, 104).map(({ PK }) => ({ PK, SK: "L" }));
        items = [...revisions, ...latest];
        keysPerPage = revisions.length;

        const { keys } = await findPage(null);
        expect(keys).toEqual(["entry-104 / REV#0001"]);
        expect(lookups[0]).toBe(100);
        expect(lookups[1]).toBe(97);
        expect(lookups.at(-1)).toBe(2);
    });
});
