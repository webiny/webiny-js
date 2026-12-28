import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { StorageCopyPlace } from "~/api/domain/StorageCopyPlace.js";

const preparations = ["users", "logins"];
const checkpoint = { stage: "copy" } as any;

const reload = (place: StorageCopyPlace) => {
    return StorageCopyPlace.fromStored(JSON.parse(JSON.stringify(place.toDto())));
};

describe("Tenant manager: a copy's place", () => {
    it("starts with the first preparation", () => {
        const place = reload(StorageCopyPlace.start());

        expect(place.isPreparing()).toBe(true);
        expect(place.resumeFrom(preparations)).toEqual({ index: 0, after: null });
        expect(place.checkpoint).toBeUndefined();
    });

    it("goes on with the preparation it was at", () => {
        const place = reload(StorageCopyPlace.preparing("logins", "7"));

        expect(place.isPreparing()).toBe(true);
        expect(place.resumeFrom(preparations)).toEqual({ index: 1, after: "7" });
    });

    it("starts over when the preparation it was at no longer exists", () => {
        const place = reload(StorageCopyPlace.preparing("removed", "7"));

        expect(place.resumeFrom(preparations)).toEqual({ index: 0, after: null });
    });

    it("copies from the start, then from the last checkpoint", () => {
        const prepared = reload(StorageCopyPlace.copying());
        expect(prepared.isPreparing()).toBe(false);
        expect(prepared.checkpoint).toBeUndefined();

        const copying = reload(StorageCopyPlace.copying(checkpoint));
        expect(copying.isPreparing()).toBe(false);
        expect(copying.checkpoint).toEqual(checkpoint);
    });
});
