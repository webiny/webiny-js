import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DateRange } from "~/admin/domain/DateRange.js";

/*
 * A range is read in the reader's own time zone, so the fixtures are built in local time: an ISO
 * string in UTC would land on another day far from UTC.
 */
const local = (month: number, day: number, hour: number): string => {
    const date = new Date(2026, month - 1, day, hour);
    return date.toISOString();
};

const range = (earliest: string, latest: string): string => {
    return DateRange.between(earliest, latest).toString();
};

describe("DateRange", () => {
    it("collapses a single day", () => {
        const text = range(local(8, 28, 9), local(8, 28, 17));

        expect(text).toBe("28 Aug");
    });

    it("shares the month across a range", () => {
        const text = range(local(9, 1, 9), local(9, 2, 17));

        expect(text).toBe("1–2 Sep");
    });

    it("names both months when the range crosses one", () => {
        const text = range(local(8, 28, 9), local(9, 2, 17));

        expect(text).toBe("28 Aug – 2 Sep");
    });

    it("returns nothing for an unparseable timestamp rather than a broken range", () => {
        const text = range("not a date", local(9, 2, 17));

        expect(text).toBe("");
    });
});
