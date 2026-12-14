import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { MenuSlug } from "./MenuSlug.js";

describe("MenuSlug.fromTitle", () => {
    it("lowercases and joins the runs of other characters with a hyphen", () => {
        expect(MenuSlug.fromTitle("Main menu – EN!")).toBe("main-menu-en");
    });

    it("returns an empty string without letters or digits", () => {
        expect(MenuSlug.fromTitle("!!")).toBe("");
    });

    it("stops at 64 characters without a trailing hyphen", () => {
        const slug = MenuSlug.fromTitle(`${"a".repeat(63)} bbb`);
        expect(slug).toBe("a".repeat(63));
        expect(MenuSlug.fromTitle("a".repeat(100))).toHaveLength(64);
    });
});
