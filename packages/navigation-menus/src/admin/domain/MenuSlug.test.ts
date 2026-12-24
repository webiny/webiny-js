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

describe("MenuSlug.isValid", () => {
    it("takes 2 to 64 lowercase letters, digits and single inner hyphens", () => {
        expect(MenuSlug.isValid("ab")).toBe(true);
        expect(MenuSlug.isValid("main-menu-2")).toBe(true);
        expect(MenuSlug.isValid("a".repeat(64))).toBe(true);
    });

    it("refuses a value out of bounds or with other characters", () => {
        expect(MenuSlug.isValid("a")).toBe(false);
        expect(MenuSlug.isValid("a".repeat(65))).toBe(false);
        expect(MenuSlug.isValid("Main")).toBe(false);
        expect(MenuSlug.isValid("main--menu")).toBe(false);
        expect(MenuSlug.isValid("-main")).toBe(false);
    });
});
