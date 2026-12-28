import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TenantDataCounts } from "~/domain/tenancy/TenantDataCounts.js";
import { TenantDataKind } from "~/domain/tenancy/TenantDataKind.js";
import { TenantDataKinds } from "~/domain/tenancy/TenantDataKinds.js";
import { TenantDataPage } from "~/domain/tenancy/TenantDataPage.js";
import { TenantDataRecord } from "~/domain/tenancy/TenantDataRecord.js";
import { UnrecognisedRecords } from "~/domain/tenancy/UnrecognisedRecords.js";

const groups = TenantDataKind.create({ id: "groups", label: "groups" });
const models = TenantDataKind.create({ id: "models", label: "models", after: [groups] });
const entries = TenantDataKind.create({ id: "entries", label: "entries", after: [models] });

describe("TenantDataKinds", () => {
    it("orders the kinds by what each one needs first", () => {
        const kinds = TenantDataKinds.from([entries, groups, models]);
        expect(kinds.inCopyOrder()).toEqual([groups, models, entries]);
    });

    it("ignores a needed kind that isn't there", () => {
        expect(TenantDataKinds.from([entries, groups]).inCopyOrder()).toEqual([entries, groups]);
    });

    it("refuses kinds that wait for each other", () => {
        const a = TenantDataKind.create({ id: "a", label: "a", after: [groups] });
        const loop = TenantDataKind.create({ id: "groups", label: "groups", after: [a] });
        expect(() => TenantDataKinds.from([a, loop]).inCopyOrder()).toThrow("a, groups");
    });

    it("finds the kinds another storage doesn't have", () => {
        const all = TenantDataKinds.from([groups, models, entries]);
        const some = TenantDataKinds.from([models]);
        expect(all.missingFrom(some).ids()).toEqual(["groups", "entries"]);
        expect(some.missingFrom(all).isEmpty()).toBe(true);
    });

    it("describes itself for messages", () => {
        expect(TenantDataKinds.from([groups, models]).describe()).toBe("groups, models");
        expect(TenantDataKinds.from([]).describe()).toBe("any data");
    });
});

describe("TenantDataPage.ofList", () => {
    const list = ["c", "a", "d", "b"].map(cursor => TenantDataRecord.single(groups, cursor, null));
    const readFrom = (after: string | null, limit: number) => {
        const page = TenantDataPage.ofList(list, { after, limit });
        return [page.records.map(record => record.cursor).join(""), page.next];
    };

    it("pages through a list in order, whatever order it's in", () => {
        expect(readFrom(null, 2)).toEqual(["ab", "b"]);
        expect(readFrom("b", 2)).toEqual(["cd", null]);
        expect(readFrom("b", 5)).toEqual(["cd", null]);
        expect(readFrom("d", 2)).toEqual(["", null]);
    });

    it("continues after a record that is gone", () => {
        expect(readFrom("bb", 1)).toEqual(["c", "c"]);
    });
});

describe("TenantDataKind.findConflicts", () => {
    const keys = TenantDataKind.create({
        id: "keys",
        label: "keys",
        uniqueFields: [{ name: "slug" }, { name: "token", isSecret: true }]
    });
    const find = (...keysData: { slug?: string | null; token: string }[]) => {
        const records = keysData.map((data, index) => {
            return TenantDataRecord.single(keys, String(index + 1), data);
        });
        return keys.findConflicts(records).map(conflict => conflict.message);
    };

    it("finds nothing when every record has values of its own", () => {
        expect(find({ slug: "a", token: "x" }, { slug: "A", token: "y" })).toEqual([]);
    });

    it("names what records share, but not a secret", () => {
        expect(find({ slug: "a", token: "x" }, { slug: "a", token: "x" })).toEqual([
            `2 of the keys have the same slug "a": "1", "2"`,
            `2 of the keys have the same token: "1", "2"`
        ]);
    });

    it("names the records that miss a value", () => {
        expect(find({ slug: null, token: "x" }, { token: "y" })).toEqual([
            `one of the keys has no slug: "1"`,
            `one of the keys has no slug: "2"`
        ]);
    });
});

describe("TenantDataCounts", () => {
    it("adds up the items by type, without the skipped ones", () => {
        const counts = TenantDataCounts.from({ entries: { page: 1 } });
        const entry = (type: string, items: number, skipped = false) => {
            return TenantDataRecord.create({ cursor: "a", type, items, skipped, data: null });
        };
        counts.add(entries, [entry("page", 2), entry("post", 1), entry("task", 5, true)]);
        expect(counts.toData()).toEqual({ entries: { page: 3, post: 1 } });
    });

    it("finds what is missing on either side", () => {
        const counts = TenantDataCounts.from({ entries: { page: 3, post: 1, same: 2 } });
        const copy = TenantDataCounts.from();
        copy.addCounts(entries, { page: 1, extra: 1 });
        copy.addCounts(entries, { page: 1, same: 2 });
        const differences = counts.findDifferences(entries, copy);
        expect(differences.map(difference => difference.message)).toEqual([
            `entries of "extra": 0 in the tenant, 1 in the copy`,
            `entries of "page": 3 in the tenant, 2 in the copy`,
            `entries of "post": 1 in the tenant, 0 in the copy`
        ]);
    });

    it("counts a model whose id is the name of something every object has", () => {
        const counts = TenantDataCounts.from();
        const types = ["constructor", "toString"];
        counts.add(
            entries,
            types.map(type => {
                return TenantDataRecord.create({
                    cursor: type,
                    type,
                    items: 2,
                    skipped: false,
                    data: null
                });
            })
        );
        const saved = TenantDataCounts.from(JSON.parse(JSON.stringify(counts.toData())));
        expect(saved.toData()).toEqual({ entries: { constructor: 2, toString: 2 } });
        expect(saved.findDifferences(entries, counts)).toEqual([]);
        const none = saved.findDifferences(entries, TenantDataCounts.from());
        expect(none.map(({ target }) => target)).toEqual([0, 0]);
    });
});

describe("UnrecognisedRecords", () => {
    it("counts all keys and keeps the first 20, also after it was saved", () => {
        const keys = Array.from({ length: 30 }, (_, index) => `key-${index}`);
        const records = UnrecognisedRecords.none();
        expect(records.toData()).toEqual({ count: 0, examples: [] });

        records.add(keys.slice(0, 15));
        const saved = UnrecognisedRecords.from(JSON.parse(JSON.stringify(records.toData())));
        saved.add(keys.slice(15));
        saved.add(["one more"]);
        expect(saved.toData()).toEqual({ count: 31, examples: keys.slice(0, 20) });
    });

    it("tells whether there are any, and how many aren't among the examples", () => {
        const records = UnrecognisedRecords.none();
        expect(records.isEmpty()).toBe(true);
        expect(records.countBeyondExamples()).toBe(0);

        records.add(Array.from({ length: 20 }, (_, index) => `key-${index}`));
        expect(records.isEmpty()).toBe(false);
        expect(records.countBeyondExamples()).toBe(0);

        records.add(["one more"]);
        expect(records.countBeyondExamples()).toBe(1);
    });
});
