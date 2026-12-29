import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TenantCopyAccessPlace } from "~/domain/tenancy/TenantCopyAccessPlace.js";

const report = { counts: {}, unrecognised: { count: 0, examples: [] } };
const now = new Date("2026-01-01T12:00:00.000Z");
const at = { kind: "teams", after: null };

const later = (seconds: number) => new Date(now.getTime() + seconds * 1000);

describe("TenantCopyAccessPlace", () => {
    it("counts for two minutes after it was saved", () => {
        const start = TenantCopyAccessPlace.start(report);
        expect(start.isRecent(now)).toBe(false);

        const saved = JSON.parse(JSON.stringify(start.moveTo(at, 3, now).toData()));
        const place = TenantCopyAccessPlace.fromStored(saved);

        expect(place).toMatchObject({ at, round: 3, report });
        expect(place.isRecent(later(119))).toBe(true);
        expect(place.isRecent(later(120))).toBe(false);
    });

    it("starts again with a new round and the same report", () => {
        const restarted = TenantCopyAccessPlace.start(report).moveTo(at, 3, now).restart();

        expect(restarted.toData()).toEqual({ at: null, round: null, savedOn: null, report });
    });
});
