import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { slugFromTitle } from "./slugFromTitle.js";

describe("slugFromTitle", () => {
    it("lowercases and joins the runs of other characters with a hyphen", () => {
        expect(slugFromTitle("Main menu – EN!")).toBe("main-menu-en");
    });

    it("returns an empty string without letters or digits", () => {
        expect(slugFromTitle("!!")).toBe("");
    });

    it("stops at 64 characters without a trailing hyphen", () => {
        const slug = slugFromTitle(`${"a".repeat(63)} bbb`);
        expect(slug).toBe("a".repeat(63));
        expect(slugFromTitle("a".repeat(100))).toHaveLength(64);
    });
});
