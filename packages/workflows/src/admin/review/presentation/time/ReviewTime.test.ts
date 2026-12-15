// @vitest-environment jsdom
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ReviewTime } from "./ReviewTime.js";

describe("ReviewTime.timeOfDay", () => {
    it("writes a 24-hour HH:MM with padding", () => {
        expect(ReviewTime.timeOfDay(new Date(2026, 9, 6, 9, 5))).toBe("09:05");
        expect(ReviewTime.timeOfDay(new Date(2026, 9, 6, 14, 20))).toBe("14:20");
    });
});

describe("ReviewTime.startOfDay", () => {
    it("returns the local midnight of the day as a timestamp", () => {
        const result = ReviewTime.startOfDay(new Date(2026, 9, 6, 14, 20, 30));
        expect(result).toBe(new Date(2026, 9, 6).getTime());
    });
});

const NOW = new Date(2026, 9, 16, 15, 0);

const at = (year: number, month: number, day: number, hour: number, minute: number): string => {
    return new Date(year, month, day, hour, minute).toISOString();
};

describe("ReviewTime.formatted (QBZ-54)", () => {
    it("returns an empty string for an invalid date", () => {
        expect(ReviewTime.formatted("not a date", NOW)).toBe("");
    });

    it("shows today as the time only", () => {
        expect(ReviewTime.formatted(at(2026, 9, 16, 14, 20), NOW)).toBe("14:20");
    });

    it("pads minutes and hours", () => {
        expect(ReviewTime.formatted(at(2026, 9, 16, 9, 5), NOW)).toBe("09:05");
    });

    it("shows yesterday", () => {
        expect(ReviewTime.formatted(at(2026, 9, 15, 14, 20), NOW)).toBe("Yesterday 14:20");
    });

    it("shows earlier this year with the day and month", () => {
        expect(ReviewTime.formatted(at(2026, 9, 6, 14, 20), NOW)).toBe("6 Oct, 14:20");
    });

    it("shows older dates with the year", () => {
        expect(ReviewTime.formatted(at(2025, 9, 6, 14, 20), NOW)).toBe("6 Oct 2025, 14:20");
    });
});

describe("ReviewTime.full", () => {
    it("formats a valid date with its weekday, time and timezone", () => {
        const result = ReviewTime.full(new Date(2026, 9, 6, 14, 20).toISOString());
        expect(result).toMatch(/^Tue 6 Oct 2026, 14:20 /);
    });

    it("returns an empty string for an invalid date instead of throwing", () => {
        expect(ReviewTime.full("not a date")).toBe("");
    });
});
