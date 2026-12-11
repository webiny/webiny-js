import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TimelineFilters } from "~/admin/domain/TimelineFilters.js";

describe("TimelineFilters", () => {
    it("is inactive with no filters", () => {
        const filters = TimelineFilters.of({});

        expect(filters.isActive()).toBe(false);
    });

    it("is active for either filter", () => {
        const byRevision = TimelineFilters.of({ revision: "abc#0001" });
        const byActor = TimelineFilters.of({ actorId: "u-1" });

        expect(byRevision.isActive()).toBe(true);
        expect(byActor.isActive()).toBe(true);
    });

    it("ignores an empty string, which a cleared select produces", () => {
        const filters = TimelineFilters.of({ revision: "", actorId: "" });

        expect(filters.isActive()).toBe(false);
    });
});
