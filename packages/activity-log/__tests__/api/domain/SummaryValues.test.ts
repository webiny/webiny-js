import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { EntryValues } from "~/api/domain/EntryValues.js";
import { SummaryValues } from "~/api/domain/SummaryValues.js";
import type { SummaryValueEntry } from "~/api/domain/types.js";

const entry = (path: string, before: unknown, after: unknown): SummaryValueEntry => {
    return { path, label: path, before, after };
};

describe("reading a save's values by path", () => {
    const before = EntryValues.from({
        title: "Old",
        author: { name: "Ada" },
        sections: [{ _id: "s1", heading: "First" }, { heading: "Unidentified" }],
        tags: ["a", "b"]
    });
    const after = EntryValues.from({
        title: "New",
        author: { name: "Grace" },
        sections: [{ _id: "s1", heading: "Changed" }, { heading: "Renamed" }],
        tags: ["a", "c"]
    });

    const between = (path: string) => {
        const values = SummaryValues.between({
            changeset: [{ path, label: path }],
            before,
            after
        });
        return values.entries[0];
    };

    it("follows a field", () => {
        expect(between("title")).toMatchObject({ before: "Old", after: "New" });
    });

    it("follows a nested field", () => {
        expect(between("author.name")).toMatchObject({ before: "Ada", after: "Grace" });
    });

    it("follows an identified item", () => {
        expect(between("sections#s1.heading")).toMatchObject({ before: "First", after: "Changed" });
    });

    it("follows a positional item", () => {
        expect(between("sections[1].heading")).toMatchObject({
            before: "Unidentified",
            after: "Renamed"
        });
        expect(between("tags[1]")).toMatchObject({ before: "b", after: "c" });
    });

    it("reads a path that doesn't resolve as absent", () => {
        expect(between("sections#gone.heading")).toMatchObject({
            before: undefined,
            after: undefined
        });
        expect(between("title.nothing")).toMatchObject({ before: undefined, after: undefined });
    });

    it("reads an entry with no values as absent", () => {
        const values = SummaryValues.between({
            changeset: [{ path: "title", label: "Title" }],
            before: EntryValues.from(undefined),
            after
        });

        expect(values.entries[0]).toEqual({
            path: "title",
            label: "Title",
            before: undefined,
            after: "New"
        });
    });
});

describe("a run's bundle", () => {
    it("keeps the run's first before and takes the latest after", () => {
        const run = SummaryValues.from([entry("title", "one", "two")]);
        const later = SummaryValues.from([entry("title", "two", "three"), entry("body", "a", "b")]);

        expect(run.extendedWith(later).entries).toEqual([
            entry("title", "one", "three"),
            entry("body", "a", "b")
        ]);
    });
});

describe("its size", () => {
    it("is the serialised bundle in bytes", () => {
        const values = SummaryValues.from([entry("t", "é", "e")]);

        expect(values.byteSize()).toBe(Buffer.byteLength(JSON.stringify(values.entries), "utf8"));
    });

    it("counts a value that can't be serialised as too large for anything", () => {
        const cyclic: Record<string, unknown> = {};
        cyclic.self = cyclic;

        expect(SummaryValues.from([entry("t", cyclic, "x")]).byteSize()).toBe(Infinity);
    });
});
