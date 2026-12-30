import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import * as publicAdmin from "~/exports/admin/navigation-menus.js";

describe("navigation-menus public admin exports", () => {
    it("exposes exactly the public value exports", () => {
        expect(Object.keys(publicAdmin).sort()).toEqual(["NavigationMenusConfig"]);
    });
});
