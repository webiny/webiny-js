import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Timestamp } from "~/admin/domain/Timestamp.js";

describe("Timestamp", () => {
    it("formats a valid time in the reader's locale", () => {
        const time = Timestamp.of("2026-09-10T10:00:00.000Z");
        const date = new Date("2026-09-10T10:00:00.000Z");

        expect(time.isValid()).toBe(true);
        expect(time.exact()).toBe(date.toLocaleString());
        expect(time.toString()).toBe("2026-09-10T10:00:00.000Z");
    });

    it("gives the clock to the minute, and to the second where saves share a minute", () => {
        const time = Timestamp.of("2026-09-10T10:00:42.000Z");

        expect(time.preciseClock().length).toBeGreaterThan(time.clock().length);
    });

    it("shows a time that doesn't parse as it came, everywhere", () => {
        const time = Timestamp.of("not a time");

        expect(time.isValid()).toBe(false);
        expect(time.exact()).toBe("not a time");
        expect(time.clock()).toBe("not a time");
        expect(time.preciseClock()).toBe("not a time");
    });

    it("spans two different times, and collapses to one when they are the same", () => {
        const earlier = Timestamp.of("2026-09-10T10:00:00.000Z");
        const later = Timestamp.of("2026-09-10T11:00:00.000Z");
        const same = Timestamp.of("2026-09-10T11:00:00.000Z");

        expect(earlier.exactUntil(later)).toBe(`${earlier.exact()} — ${later.exact()}`);
        expect(same.exactUntil(later)).toBe(later.exact());
    });

    it("doesn't start a span at a time that doesn't parse", () => {
        const broken = Timestamp.of("not a time");
        const later = Timestamp.of("2026-09-10T11:00:00.000Z");

        expect(broken.exactUntil(later)).toBe(later.exact());
    });
});
