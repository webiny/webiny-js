import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ExclusionPeriod } from "~/shared/settings/ExclusionPeriod.js";

const ENDS_ON = "2026-10-20T21:59:59.999Z";
const ENDS_AT = Date.parse(ENDS_ON);

describe("ExclusionPeriod", () => {
    it("is active without an end date", () => {
        expect(ExclusionPeriod.from(null).isActiveAt(ENDS_AT)).toBe(true);
        expect(ExclusionPeriod.from(undefined).isActiveAt(ENDS_AT)).toBe(true);
        expect(ExclusionPeriod.from("").isActiveAt(ENDS_AT)).toBe(true);
    });

    it("is active until the instant before its end", () => {
        expect(ExclusionPeriod.from(ENDS_ON).isActiveAt(ENDS_AT - 1)).toBe(true);
    });

    it("is expired at its end and after it", () => {
        expect(ExclusionPeriod.from(ENDS_ON).isActiveAt(ENDS_AT)).toBe(false);
        expect(ExclusionPeriod.from(ENDS_ON).isActiveAt(ENDS_AT + 1)).toBe(false);
    });
});
