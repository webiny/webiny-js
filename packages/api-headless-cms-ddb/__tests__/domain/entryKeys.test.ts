import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { EntryModelPartitionKey } from "~/domain/EntryModelPartitionKey.js";
import { EntryPartitionKey } from "~/domain/EntryPartitionKey.js";
import { EntrySortKey } from "~/domain/EntrySortKey.js";

describe("EntryPartitionKey", () => {
    it("is the same for an entry and its revisions", () => {
        expect(EntryPartitionKey.from("root", "abc").toString()).toBe("T#root#CMS#CME#abc");
        expect(EntryPartitionKey.from("root", "abc#0002").toString()).toBe("T#root#CMS#CME#abc");
    });

    it("reads the entry's id back, for its own tenant only", () => {
        const key = EntryPartitionKey.from("root", "abc").toString();
        expect(EntryPartitionKey.parse("root", key)?.entryId).toBe("abc");
        expect(EntryPartitionKey.parse("other", key)).toBeNull();
        expect(EntryPartitionKey.parse("root", "T#root#CMS#CM")).toBeNull();
    });
});

describe("EntryModelPartitionKey", () => {
    it("is another one for all revisions, the latest and the published ones", () => {
        const keys = [
            EntryModelPartitionKey.revisions("root", "article"),
            EntryModelPartitionKey.latest("root", "article"),
            EntryModelPartitionKey.published("root", "article")
        ];
        expect(keys.map(key => key.toString())).toEqual([
            "T#root#CMS#CME#M#article#A",
            "T#root#CMS#CME#M#article#L",
            "T#root#CMS#CME#M#article#P"
        ]);
    });
});

describe("EntrySortKey", () => {
    it("tells revisions from the copies of the latest and published one", () => {
        const keys = [EntrySortKey.revision(12), EntrySortKey.latest(), EntrySortKey.published()];
        const values = keys.map(key => key.toString());
        expect(values).toEqual(["REV#0012", "L", "P"]);
        expect(values.map(EntrySortKey.isRevision)).toEqual([true, false, false]);
    });

    it("matches only its own stored value", () => {
        expect(EntrySortKey.latest().matches("L")).toBe(true);
        expect(EntrySortKey.latest().matches("P")).toBe(false);
        expect(EntrySortKey.revision(1).matches("REV#0001")).toBe(true);
        expect(EntrySortKey.revision(1).matches("REV#0002")).toBe(false);
    });
});
