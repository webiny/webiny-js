import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { TypeChangeText } from "./TypeChangeText.js";

describe("TypeChangeText", () => {
    it("names the lifted children when nothing is lost", () => {
        expect(TypeChangeText.from("Group", [], false, 2).toString()).toBe(
            "Its 2 child nodes move up one level. The title and custom fields stay."
        );
        expect(TypeChangeText.from("Group", [], false, 1).toString()).toBe(
            "Its 1 child node moves up one level. The title and custom fields stay."
        );
    });

    it("says the settings are cleared when the type has no field labels", () => {
        expect(TypeChangeText.from("Group", [], true, 0).toString()).toBe(
            "Its Group settings are cleared."
        );
        expect(TypeChangeText.from("Group", [], true, 1).toString()).toBe(
            "Its Group settings are cleared, and its 1 child node moves up one level."
        );
    });

    it("lists the cleared fields", () => {
        expect(TypeChangeText.from("External link", ["URL"], true, 0).toString()).toBe(
            "These fields of External link are cleared: URL. The title, custom fields and child nodes stay."
        );
        expect(TypeChangeText.from("External link", ["URL", "Target"], true, 3).toString()).toBe(
            "These fields of External link are cleared: URL, Target. The title and custom fields stay, and its 3 child nodes move up one level."
        );
    });
});
