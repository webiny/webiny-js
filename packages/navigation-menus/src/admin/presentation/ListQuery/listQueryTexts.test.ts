import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import { createQueryFields } from "~/admin/testing/createQueryFields.js";
import { limitErrorText } from "./limitErrorText.js";
import { limitNote } from "./limitNote.js";
import { limitToText } from "./limitToText.js";
import { parseLimitText } from "./parseLimitText.js";
import { rawWhereErrors } from "./rawWhereErrors.js";
import { sameWhere } from "./sameWhere.js";
import { unavailableRowText } from "./unavailableRowText.js";

const row = (fieldId: string, operator: string): QueryRow => ({
    key: "r",
    fieldId,
    operator,
    value: "x",
    filled: true,
    unavailable: "operator"
});

describe("list form helpers", () => {
    it("parses the limit text, removing an empty, non-integer or below-one value", () => {
        expect(parseLimitText("25")).toBe(25);
        expect(parseLimitText(" 7 ")).toBe(7);
        expect(parseLimitText("1")).toBe(1);
        expect(parseLimitText("0")).toBeUndefined();
        expect(parseLimitText("-3")).toBeUndefined();
        expect(parseLimitText("-0")).toBeUndefined();
        expect(parseLimitText("")).toBeUndefined();
        expect(parseLimitText("2.5")).toBeUndefined();
        expect(parseLimitText("1e3")).toBeUndefined();
        expect(parseLimitText("ten")).toBeUndefined();
    });

    it("shows a stored limit as text, anything else as empty", () => {
        expect(limitToText(25)).toBe("25");
        expect(limitToText(0)).toBe("0");
        expect(limitToText(undefined)).toBe("");
        expect(limitToText("25")).toBe("");
    });

    it("compares where values by content, no filter as the same", () => {
        expect(sameWhere({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
        expect(sameWhere(undefined, null)).toBe(true);
        expect(sameWhere(undefined, {})).toBe(false);
        expect(sameWhere({ a: 1 }, { a: 2 })).toBe(false);
    });

    it("notes the default and the maximum", () => {
        expect(limitNote(100)).toBe("Default 10, up to 100");
        expect(limitNote(0)).toBe("Default 10");
    });

    it("words the limit error, with the changed maximum only when asked", () => {
        expect(limitErrorText(50, true)).toBe(
            "Use 50 or less. The maximum changed after this rule was saved."
        );
        expect(limitErrorText(50, false)).toBe("Use 50 or less.");
    });

    it("words an unavailable row with the label or the id", () => {
        const fields = createQueryFields();
        expect(unavailableRowText(row("title", "not_contains"), fields)).toBe(
            'The condition "Title does not contain" is no longer allowed.'
        );
        expect(unavailableRowText(row("publishedOn", "lte"), fields)).toBe(
            'The condition "Published on on or before" is no longer allowed.'
        );
        expect(unavailableRowText(row("region", "eq"), fields)).toBe(
            'The condition "region is" is no longer allowed.'
        );
    });

    it("lists where errors as path lines", () => {
        expect(
            rawWhereErrors({
                "where.AND.0.region": "Unknown field.",
                limit: "Too big.",
                where: "Bad."
            })
        ).toEqual(["where.AND.0.region: Unknown field.", "where: Bad."]);
    });
});
