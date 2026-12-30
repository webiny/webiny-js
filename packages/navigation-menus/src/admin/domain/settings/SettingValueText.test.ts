import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { SettingValueText } from "./SettingValueText.js";

const LABELS: Record<string, string> = { add: "Always add", leave: "Keep as built" };

describe("SettingValueText", () => {
    it("returns a string as is", () => {
        expect(SettingValueText.from("a b").toString()).toBe("a b");
    });

    it("stringifies a number", () => {
        expect(SettingValueText.from(3).toString()).toBe("3");
    });

    it("stringifies a boolean", () => {
        expect(SettingValueText.from(false).toString()).toBe("false");
    });

    it("stringifies an object", () => {
        expect(SettingValueText.from({ a: 1 }).toString()).toBe('{"a":1}');
    });

    it("returns an empty string for undefined", () => {
        expect(SettingValueText.from(undefined).toString()).toBe("");
    });

    it("returns the label of a labelled value", () => {
        expect(SettingValueText.from("add", LABELS).toString()).toBe("Always add");
    });

    it("keeps the rule for a value without a label", () => {
        expect(SettingValueText.from("other", LABELS).toString()).toBe("other");
        expect(SettingValueText.from({ a: 1 }, LABELS).toString()).toBe('{"a":1}');
        expect(SettingValueText.from({ a: 1 }, null).toString()).toBe('{"a":1}');
    });
});
