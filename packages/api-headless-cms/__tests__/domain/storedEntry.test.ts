import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { StoredEntry } from "~/domain/tenantCopy/index.js";

const NOW = new Date("2026-12-27T12:00:00.000Z");
const NOW_IN_SECONDS = NOW.getTime() / 1000;

const toRecord = (modelId: string, ...expiresAt: (number | null | undefined)[]) => {
    const revisions = expiresAt.map((value, index) => ({
        isLatest: false,
        isPublished: false,
        data: { id: `entry#000${index + 1}`, version: index + 1, values: {}, expiresAt: value }
    }));
    return StoredEntry.from({ modelId, entryId: "entry", revisions }).toRecord("entry", NOW);
};

describe("StoredEntry", () => {
    it("is counted under its model, by its revisions", () => {
        const record = toRecord("article", null, undefined);
        expect(record).toMatchObject({
            cursor: "entry",
            type: "article",
            items: 2,
            skipped: false
        });
    });

    it.each(["wbyTask", "wbyTaskLog", "wbyRecordLock"])("leaves %s entries behind", modelId => {
        expect(toRecord(modelId, null).skipped).toBe(true);
    });

    it("leaves an entry behind once all its revisions have expired", () => {
        expect(toRecord("article", NOW_IN_SECONDS).skipped).toBe(true);
        expect(toRecord("article", NOW_IN_SECONDS + 1).skipped).toBe(false);
        expect(toRecord("article", NOW_IN_SECONDS - 1, null).skipped).toBe(false);
    });

    it("hands over each revision with what it has from the entry", () => {
        const first = { id: "entry#0001", version: 1, values: { title: "Old" } };
        const second = { id: "entry#0002", version: 2, values: { title: "New" } };
        const entry = StoredEntry.from({
            modelId: "article",
            entryId: "entry",
            revisions: [
                { isLatest: false, isPublished: true, data: first },
                { isLatest: true, isPublished: false, data: second }
            ]
        });

        const ids = { modelId: "article", entryId: "entry" };
        expect(entry.toRevisions()).toEqual([
            { ...first, ...ids, isLatest: false, isPublished: true },
            { ...second, ...ids, isLatest: true, isPublished: false }
        ]);
    });
});
