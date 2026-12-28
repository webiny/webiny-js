import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { QueryField } from "~/admin/domain/listQuery/QueryField.js";
import type { QueryRow } from "~/admin/domain/listQuery/QueryRow.js";
import { createQueryFields } from "~/admin/testing/createQueryFields.js";
import { ConditionValueVm } from "./ConditionValueVm.js";

const FIELDS = createQueryFields();

const fieldOf = (id: string): QueryField => {
    const field = FIELDS.find(item => item.id === id);
    if (!field) {
        throw new Error(`No field ${id}.`);
    }
    return field;
};

const row = (overrides: Partial<QueryRow>): QueryRow => ({
    key: "r1",
    fieldId: "title",
    operator: "eq",
    value: null,
    filled: false,
    unavailable: null,
    ...overrides
});

describe("ConditionValueVm", () => {
    it("has no value input for is empty", () => {
        const vm = ConditionValueVm.from({
            field: fieldOf("title"),
            row: row({ operator: "empty" }),
            error: null
        });
        expect(vm.kind).toBe("none");
    });

    it("shows the last input over the stored value", () => {
        const field = fieldOf("title");
        const typed = ConditionValueVm.from({
            field,
            row: row({ value: "Stored", input: "Typed" }),
            error: null
        });
        expect(typed.text).toBe("Typed");
        const stored = ConditionValueVm.from({ field, row: row({ value: "Stored" }), error: null });
        expect(stored.text).toBe("Stored");
    });

    it("turns the error into a failed validation", () => {
        const field = fieldOf("title");
        const failed = ConditionValueVm.from({ field, row: row({}), error: "Enter a value." });
        expect(failed.validation).toEqual({ isValid: false, message: "Enter a value." });
        const fine = ConditionValueVm.from({ field, row: row({}), error: null });
        expect(fine.validation).toBeUndefined();
    });

    it("adds a kept choice the field cannot show", () => {
        const vm = ConditionValueVm.from({
            field: fieldOf("category"),
            row: row({ fieldId: "category", value: "gone" }),
            error: null
        });
        expect(vm.kind).toBe("choice");
        expect(vm.choiceOptions).toEqual([
            { label: "Energy", value: "energy" },
            { label: "Water", value: "water" },
            { label: "gone (not available)", value: "gone" }
        ]);
    });

    it("gives choice list options with text values and the field note", () => {
        const rating = ConditionValueVm.from({
            field: fieldOf("rating"),
            row: row({ fieldId: "rating", operator: "in", value: [1, 3] }),
            error: null
        });
        expect(rating.kind).toBe("choiceList");
        expect(rating.texts).toEqual(["1", "3"]);
        expect(rating.choiceListOptions).toEqual([
            { label: "One", value: "1" },
            { label: "Two", value: "2" },
            { label: "3 (not available)", value: "3" }
        ]);
        const folder = ConditionValueVm.from({
            field: fieldOf("folderId"),
            row: row({ fieldId: "folderId", value: "f1" }),
            error: null
        });
        expect(folder.note).toBe("This folder only. Entries in its subfolders are not included.");
    });

    it("splits a number pair and fills a missing half with empty text", () => {
        const field = fieldOf("price");
        const pair = ConditionValueVm.from({
            field,
            row: row({ fieldId: "price", operator: "between", value: [1, 5] }),
            error: null
        });
        expect([pair.pairFrom, pair.pairTo]).toEqual(["1", "5"]);
        const half = ConditionValueVm.from({
            field,
            row: row({ fieldId: "price", operator: "between", input: ["2"] }),
            error: null
        });
        expect([half.pairFrom, half.pairTo]).toEqual(["2", ""]);
    });

    it("shows a date the picker cannot parse as text only", () => {
        const field = fieldOf("publishedOn");
        const parsed = ConditionValueVm.from({
            field,
            row: row({ fieldId: "publishedOn", operator: "gte", value: "2026-01-02" }),
            error: null
        });
        expect(parsed.dateType).toBe("date");
        expect(parsed.dateValue).toBe("2026-01-02");
        expect(parsed.dateDescription).toBeUndefined();
        const kept = ConditionValueVm.from({
            field,
            row: row({ fieldId: "publishedOn", operator: "eq", value: "soon" }),
            error: null
        });
        expect(kept.dateType).toBe("dateTimeLocal");
        expect(kept.dateValue).toBeUndefined();
        expect(kept.dateDescription).toBe("soon (not available)");
        const empty = ConditionValueVm.from({
            field,
            row: row({ fieldId: "publishedOn", operator: "eq" }),
            error: null
        });
        expect(empty.dateValue).toBeUndefined();
        expect(empty.dateDescription).toBeUndefined();
    });
});
