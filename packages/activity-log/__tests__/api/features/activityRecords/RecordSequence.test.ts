import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { RecordSequence } from "~/api/features/activityRecords/RecordSequence.js";

describe("RecordSequence", () => {
    it("orders keys minted inside one millisecond by when they were minted", () => {
        const timestamp = "2026-09-10T10:00:00.000Z";

        const keys = Array.from({ length: 12 }, () => RecordSequence.next(timestamp).value);
        const sorted = [...keys].sort();

        // Twelve, so the tick crosses from one digit to two: a padded tick keeps that in order.
        expect(sorted).toEqual(keys);
        expect(new Set(keys).size).toBe(keys.length);
    });

    it("orders keys across milliseconds by time", () => {
        const earlier = RecordSequence.next("2026-09-10T10:00:00.001Z").value;
        const later = RecordSequence.next("2026-09-10T10:00:00.002Z").value;

        expect(earlier < later).toBe(true);
    });

    it("reads back the sequence a cursor was made from", () => {
        const sequence = RecordSequence.next("2026-09-10T10:00:00.000Z");

        const cursor = sequence.toCursor();

        expect(cursor).not.toContain("2026");
        expect(RecordSequence.fromCursor(cursor)?.value).toBe(sequence.value);
    });

    it("reads no cursor, and an unreadable one, as starting over", () => {
        expect(RecordSequence.fromCursor(null)).toBeNull();
        expect(RecordSequence.fromCursor(undefined)).toBeNull();
        expect(RecordSequence.fromCursor("not-base64-json")).toBeNull();
    });
});
