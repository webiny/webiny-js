import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { ValueInputKind } from "./valueInputKind.js";
import { EmptyValueText } from "./EmptyValueText.js";

describe("EmptyValueText", () => {
    it.each<ValueInputKind>(["text", "number", "textList", "numberList", "numberPair"])(
        "asks to enter a value for %s",
        kind => {
            expect(EmptyValueText.for(kind).text).toBe("Enter a value.");
        }
    );

    it.each<ValueInputKind>(["boolean", "choice", "choiceList"])(
        "asks to choose a value for %s",
        kind => {
            expect(EmptyValueText.for(kind).text).toBe("Choose a value.");
        }
    );

    it.each<ValueInputKind>(["date", "dateTime"])("asks to choose a date for %s", kind => {
        expect(EmptyValueText.for(kind).text).toBe("Choose a date.");
    });

    it("has no text for an operator that takes no value", () => {
        expect(EmptyValueText.for("none").text).toBeNull();
    });
});
