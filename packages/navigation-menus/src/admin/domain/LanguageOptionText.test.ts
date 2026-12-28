import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { LanguageOptionText } from "./LanguageOptionText.js";

describe("LanguageOptionText", () => {
    it("reads the name and the code", () => {
        expect(LanguageOptionText.from("de-DE", "Deutsch").toString()).toBe("Deutsch (de-DE)");
    });

    it("reads the code for a language without a name", () => {
        expect(LanguageOptionText.from("de-DE").toString()).toBe("de-DE");
        expect(LanguageOptionText.from("de-DE", null).toString()).toBe("de-DE");
        expect(LanguageOptionText.from("de-DE", "").toString()).toBe("de-DE");
    });

    it("reads the code once when the name is the code", () => {
        expect(LanguageOptionText.from("de-DE", "de-DE").toString()).toBe("de-DE");
    });
});
