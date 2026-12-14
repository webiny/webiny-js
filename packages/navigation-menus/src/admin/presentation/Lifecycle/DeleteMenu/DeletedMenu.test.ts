import { describe, expect, it } from "vitest";
import { DeletedMenu } from "./DeletedMenu.js";

describe("DeletedMenu", () => {
    it("names an original by its title", () => {
        const menu = new DeletedMenu("main", "Main", null);

        expect(menu.text()).toBe("Main deleted.");
    });

    it("names a copy by its title and language", () => {
        const menu = new DeletedMenu("main-de", "Main", "German");

        expect(menu.text()).toBe("Main (German) deleted.");
    });
});
