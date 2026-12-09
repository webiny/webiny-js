import { describe, expect, it } from "vitest";
import { SettingValueText } from "./SettingValueText.js";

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
});
