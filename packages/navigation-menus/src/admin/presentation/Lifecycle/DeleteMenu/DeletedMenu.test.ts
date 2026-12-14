import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { DeletedMenu } from "./DeletedMenu.js";

describe("DeletedMenu", () => {
    it("names an original by its title", () => {
        const menu = DeletedMenu.from("main", "Main", null);

        expect(menu.text()).toBe("Main deleted.");
    });

    it("names a copy by its title and language", () => {
        const menu = DeletedMenu.from("main-de", "Main", "German");

        expect(menu.text()).toBe("Main (German) deleted.");
    });
});
