import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import { TenantDataPageReader } from "~/features/tenancy/TenantCopy/TenantDataPageReader.js";

const groups = TenantDataKind.create({ id: "groups", label: "groups" });

describe("TenantDataPageReader", () => {
    const cursors = Array.from("abcdefgh");

    /* Every record is 12 bytes of JSON. */
    const read = async (maxBytes: number, isLastPage = true, gone: string[] = []) => {
        const reads: string[] = [];
        const reader = new TenantDataPageReader(async cursors => {
            reads.push(cursors.join(""));
            return cursors
                .filter(cursor => !gone.includes(cursor))
                .map(cursor => TenantDataRecord.single(groups, cursor, "0123456789"));
        });
        const page = await reader.read({ cursors, isLastPage, maxBytes });
        return { reads, records: page.records.map(record => record.cursor), next: page.next };
    };

    it("reads all records when they fit, a few at a time", async () => {
        expect(await read(1000)).toEqual({
            reads: ["abcde", "fgh"],
            records: cursors,
            next: null
        });
        expect((await read(1000, false)).next).toBe("h");
    });

    it("ends early once it's full, always with something read", async () => {
        const first = { reads: ["abcde"], records: Array.from("abcde"), next: "e" };
        expect(await read(1)).toEqual(first);
        expect(await read(60)).toEqual(first);
        expect((await read(61)).next).toBeNull();
    });

    it("reads on when the first records are gone", async () => {
        const { records, next } = await read(1, false, Array.from("abcde"));
        expect(records).toEqual(["f", "g", "h"]);
        expect(next).toBe("h");
    });

    it("says where to go on when all records are gone", async () => {
        const { records, next } = await read(1, false, cursors);
        expect(records).toEqual([]);
        expect(next).toBe("h");
    });
});
