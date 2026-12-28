import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { NavigationMenuSlugLockedError } from "./errors.js";

describe("NavigationMenuSlugLockedError", () => {
    it("carries the API's code and reads as error.is(code)", () => {
        const error = new NavigationMenuSlugLockedError("group-1");

        expect(error.code).toBe("NavigationMenus/MenuGroup/SlugLocked");
        expect(error.is("NavigationMenus/MenuGroup/SlugLocked")).toBe(true);
        expect(error.message).toContain("group-1");
    });
});
