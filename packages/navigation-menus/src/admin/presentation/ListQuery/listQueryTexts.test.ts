import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import { createQueryFields } from "~/admin/testing/createQueryFields.js";
import { ListQueryWhere } from "~/admin/domain/listQuery/ListQueryWhere.js";
import { ListLimit } from "./ListLimit.js";
import { ListQueryErrorText } from "./ListQueryErrorText.js";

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
        expect(ListLimit.parse("25")).toBe(25);
        expect(ListLimit.parse(" 7 ")).toBe(7);
        expect(ListLimit.parse("1")).toBe(1);
        expect(ListLimit.parse("0")).toBeUndefined();
        expect(ListLimit.parse("-3")).toBeUndefined();
        expect(ListLimit.parse("-0")).toBeUndefined();
        expect(ListLimit.parse("")).toBeUndefined();
        expect(ListLimit.parse("2.5")).toBeUndefined();
        expect(ListLimit.parse("1e3")).toBeUndefined();
        expect(ListLimit.parse("ten")).toBeUndefined();
    });

    it("shows a stored limit as text, anything else as empty", () => {
        expect(ListLimit.toText(25)).toBe("25");
        expect(ListLimit.toText(0)).toBe("0");
        expect(ListLimit.toText(undefined)).toBe("");
        expect(ListLimit.toText("25")).toBe("");
    });

    it("compares where values by content, no filter as the same", () => {
        expect(ListQueryWhere.same({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
        expect(ListQueryWhere.same(undefined, null)).toBe(true);
        expect(ListQueryWhere.same(undefined, {})).toBe(false);
        expect(ListQueryWhere.same({ a: 1 }, { a: 2 })).toBe(false);
    });

    it("notes the default and the maximum", () => {
        expect(ListLimit.note(100)).toBe("Default 10, up to 100");
        expect(ListLimit.note(0)).toBe("Default 10");
    });

    it("words the limit error, with the changed maximum only when asked", () => {
        expect(ListLimit.errorText(50, true)).toBe(
            "Use 50 or less. The maximum changed after this rule was saved."
        );
        expect(ListLimit.errorText(50, false)).toBe("Use 50 or less.");
    });

    it("words an unavailable row with the label or the id", () => {
        const fields = createQueryFields();
        expect(ListQueryErrorText.unavailableRow(row("title", "not_contains"), fields)).toBe(
            'The condition "Title does not contain" is no longer allowed.'
        );
        expect(ListQueryErrorText.unavailableRow(row("publishedOn", "lte"), fields)).toBe(
            'The condition "Published on on or before" is no longer allowed.'
        );
        expect(ListQueryErrorText.unavailableRow(row("region", "eq"), fields)).toBe(
            'The condition "region is" is no longer allowed.'
        );
    });

    it("lists where errors as path lines", () => {
        expect(
            ListQueryErrorText.rawWhere({
                "where.AND.0.region": "Unknown field.",
                limit: "Too big.",
                where: "Bad."
            })
        ).toEqual(["where.AND.0.region: Unknown field.", "where: Bad."]);
    });
});
