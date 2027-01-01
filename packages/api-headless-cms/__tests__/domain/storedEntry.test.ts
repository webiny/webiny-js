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
    return StoredEntry.from({ modelId, entryId: "entry", revisions }).toRecord(NOW);
};

describe("StoredEntry", () => {
    it("is counted once, under its model", () => {
        const record = toRecord("article", null, undefined);
        expect(record).toMatchObject({
            key: "article/entry",
            cursor: "article/entry",
            type: "article",
            skipped: false
        });
    });

    it("leaves record locks behind, and takes background tasks and their logs along", () => {
        expect(toRecord("wbyRecordLock", null).skipped).toBe(true);
        expect(toRecord("wbyTask", null).skipped).toBe(false);
        expect(toRecord("wbyTaskLog", null).skipped).toBe(false);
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
