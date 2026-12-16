import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ListTitleRequirement } from "./ListTitleRequirement.js";

describe("ListTitleRequirement", () => {
    it("requires a title when the placement is children", () => {
        expect(ListTitleRequirement.for({ expandPlacement: "children" })).toBe(true);
    });

    it("requires a title when no placement is set", () => {
        expect(ListTitleRequirement.for({})).toBe(true);
    });

    it("does not require a title when the placement is inline", () => {
        expect(ListTitleRequirement.for({ expandPlacement: "inline" })).toBe(false);
    });
});
