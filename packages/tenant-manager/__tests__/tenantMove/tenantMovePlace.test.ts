import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TenantMovePlace } from "~/api/domain/TenantMovePlace.js";
import { createCheckpoint } from "./createMove.js";

const preparations = ["users", "logins"];

const reload = (place: TenantMovePlace) => {
    return TenantMovePlace.fromStored(JSON.parse(JSON.stringify(place.toDto())));
};

describe("Tenant manager: the place of a move before the switch", () => {
    it("starts with the first preparation", () => {
        const place = reload(TenantMovePlace.start());

        expect(place.isPreparing()).toBe(true);
        expect(place.resumeFrom(preparations)).toEqual({ index: 0, after: null });
        expect(place.checkpoint).toBeUndefined();
        expect(place.step).toBe("check");
    });

    it("goes on with the preparation it was at", () => {
        const place = reload(TenantMovePlace.preparing("logins", "7"));

        expect(place.isPreparing()).toBe(true);
        expect(place.resumeFrom(preparations)).toEqual({ index: 1, after: "7" });
    });

    it("starts over when the preparation it was at no longer exists", () => {
        const place = reload(TenantMovePlace.preparing("removed", "7"));

        expect(place.resumeFrom(preparations)).toEqual({ index: 0, after: null });
    });

    it("copies from the start, then from the last checkpoint", () => {
        const prepared = reload(TenantMovePlace.copying());
        expect(prepared.isPreparing()).toBe(false);
        expect(prepared.checkpoint).toBeUndefined();
        expect(prepared.copied).toEqual([]);

        const checkpoint = createCheckpoint("copy", 3);
        const copying = reload(TenantMovePlace.copying(checkpoint));
        expect(copying.isPreparing()).toBe(false);
        expect(copying.checkpoint).toEqual(checkpoint);
        expect(copying.copied).toEqual([
            { kind: "articles", label: "Articles", done: 3, total: 4 }
        ]);
    });

    it("tells which step each stage of the copy belongs to", () => {
        const stages = ["check", "count", "copy", "verify", "report", "access"] as const;

        const steps = stages.map(stage => TenantMovePlace.copying(createCheckpoint(stage)).step);

        expect(steps).toEqual(["check", "check", "copy", "verify", "verify", "access"]);
    });

    it("forgets who was compared already, and keeps the rest", () => {
        const report = { counts: {}, unrecognised: { count: 0, examples: [] } };
        const compared = { at: { kind: "teams", after: null }, round: 3, savedOn: "now", report };
        const place = TenantMovePlace.copying(createCheckpoint("access", 4, compared));

        expect(place.withoutAccess().checkpoint).toEqual(
            createCheckpoint("access", 4, { at: null, round: null, savedOn: null, report })
        );
        const copying = TenantMovePlace.copying(createCheckpoint("copy", 1));
        expect(copying.withoutAccess().toDto()).toEqual(copying.toDto());
    });

    it("is the same place however often who has access was compared", () => {
        const report = { counts: {}, unrecognised: { count: 0, examples: [] } };
        const compare = (round: number | null, savedOn: string | null) => {
            const at = round === null ? null : { kind: "teams", after: null };
            const place = { at, round, savedOn, report };
            return reload(TenantMovePlace.copying(createCheckpoint("access", 4, place)));
        };

        const { fingerprint } = compare(1, "2026-01-01T12:00:00.000Z");

        expect(compare(2, "2026-01-01T12:03:00.000Z").fingerprint).toBe(fingerprint);
        expect(compare(null, null).fingerprint).toBe(fingerprint);
        const verifying = TenantMovePlace.copying(createCheckpoint("verify", 4));
        expect(verifying.fingerprint).not.toBe(fingerprint);
    });
});
