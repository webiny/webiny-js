import { describe, expect, it } from "vitest";
import { Duration } from "~/admin/domain/Duration.js";

const START = "2026-12-28T10:00:00.000Z";
const of = (seconds: number) => {
    const end = new Date(Date.parse(START) + seconds * 1000).toISOString();
    return Duration.between(START, end).toString();
};

describe("Tenant Manager — how long something took", () => {
    it("names at most two units, and leaves out an empty one", () => {
        expect([0.4, 12, 60, 185, 3600, 7500].map(of)).toEqual([
            "less than 1 s",
            "12 s",
            "1 min",
            "3 min 5 s",
            "1 h",
            "2 h 5 min"
        ]);
    });

    it("is never negative", () => {
        expect(of(-5)).toBe("less than 1 s");
    });
});
