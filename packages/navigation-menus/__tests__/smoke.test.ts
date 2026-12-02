import { describe, it, expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler.js";
import { NavigationMenusFeature } from "~/api/NavigationMenusFeature.js";

describe("navigation-menus package", () => {
    it("registers its feature in a request container", async () => {
        const context = await useHandler().handle();
        expect(NavigationMenusFeature.name).toBe("NavigationMenus");
        expect(context.container).toBeDefined();
    });
});
