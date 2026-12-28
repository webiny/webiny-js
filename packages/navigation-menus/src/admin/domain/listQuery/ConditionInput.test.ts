import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createQueryFields } from "~/admin/testing/createQueryFields.js";
import type { QueryField } from "./QueryField.js";
import type { ConditionValue } from "./QueryRow.js";
import { ConditionInput } from "./ConditionInput.js";

const FIELDS = createQueryFields();

const field = (id: string): QueryField => {
    const found = FIELDS.find(item => item.id === id);
    if (!found) {
        throw new Error(`No field ${id}.`);
    }
    return found;
};

interface ConversionCase {
    name: string;
    fieldId: string;
    operator: string;
    input: unknown;
    value: ConditionValue | undefined;
}

const CASES: ConversionCase[] = [
    { name: "text", fieldId: "title", operator: "eq", input: "Hello", value: "Hello" },
    { name: "cleared text", fieldId: "title", operator: "eq", input: "", value: undefined },
    { name: "number", fieldId: "price", operator: "gte", input: "12.5", value: 12.5 },
    { name: "zero", fieldId: "price", operator: "eq", input: "0", value: 0 },
    { name: "empty number", fieldId: "price", operator: "eq", input: "", value: undefined },
    { name: "not a number", fieldId: "price", operator: "eq", input: "12a", value: undefined },
    { name: "infinite number", fieldId: "price", operator: "eq", input: "1e999", value: undefined },
    {
        name: "infinite list number",
        fieldId: "price",
        operator: "in",
        input: ["1", "1e999"],
        value: undefined
    },
    {
        name: "infinite pair",
        fieldId: "price",
        operator: "between",
        input: ["1", "-1e999"],
        value: undefined
    },
    { name: "boolean true", fieldId: "active", operator: "eq", input: "true", value: true },
    { name: "boolean false", fieldId: "active", operator: "not", input: "false", value: false },
    { name: "no boolean", fieldId: "active", operator: "eq", input: "", value: undefined },
    { name: "choice", fieldId: "category", operator: "eq", input: "energy", value: "energy" },
    { name: "number choice", fieldId: "rating", operator: "eq", input: "2", value: 2 },
    { name: "unknown choice", fieldId: "folderId", operator: "eq", input: "root", value: "root" },
    { name: "choice list", fieldId: "rating", operator: "in", input: ["1", "2"], value: [1, 2] },
    { name: "text list", fieldId: "title", operator: "in", input: ["a", "b"], value: ["a", "b"] },
    { name: "empty list", fieldId: "title", operator: "in", input: [], value: undefined },
    {
        name: "number list",
        fieldId: "price",
        operator: "not_in",
        input: ["1", "2.5"],
        value: [1, 2.5]
    },
    {
        name: "bad number list",
        fieldId: "price",
        operator: "in",
        input: ["1", "x"],
        value: undefined
    },
    { name: "between", fieldId: "price", operator: "between", input: ["1", "9"], value: [1, 9] },
    {
        name: "half between",
        fieldId: "price",
        operator: "between",
        input: ["1", ""],
        value: undefined
    },
    {
        name: "date",
        fieldId: "publishedOn",
        operator: "lte",
        input: "2026-12-07",
        value: "2026-12-07"
    },
    {
        name: "datetime",
        fieldId: "publishedOn",
        operator: "eq",
        input: "2026-12-07T10:00:00.000Z",
        value: "2026-12-07T10:00:00.000Z"
    },
    { name: "is empty", fieldId: "title", operator: "empty", input: undefined, value: null },
    { name: "is not empty", fieldId: "price", operator: "not_empty", input: "x", value: null }
];

describe("ConditionInput.toValue", () => {
    it.each(CASES)("converts $name", ({ fieldId, operator, input, value }) => {
        expect(ConditionInput.toValue(field(fieldId), operator, input)).toEqual(value);
    });

    it("keeps at most 50 list values", () => {
        const input = Array.from({ length: 60 }, (_, index) => `v${index}`);
        const value = ConditionInput.toValue(field("title"), "in", input);
        expect(Array.isArray(value) && value.length).toBe(50);
    });
});

describe("ConditionInput.fromValue", () => {
    it("gives each input its shape", () => {
        expect(ConditionInput.fromValue(field("price"), "eq", 0)).toBe("0");
        expect(ConditionInput.fromValue(field("active"), "eq", false)).toBe("false");
        expect(ConditionInput.fromValue(field("rating"), "eq", 2)).toBe("2");
        expect(ConditionInput.fromValue(field("price"), "in", [1, 2])).toEqual(["1", "2"]);
        expect(ConditionInput.fromValue(field("price"), "between", [1, 9])).toEqual(["1", "9"]);
        expect(ConditionInput.fromValue(field("price"), "between", null)).toEqual(["", ""]);
        expect(ConditionInput.fromValue(field("title"), "eq", "")).toBe("");
        expect(ConditionInput.fromValue(field("title"), "empty", null)).toBeUndefined();
    });

    it("round-trips every converted value", () => {
        for (const item of CASES) {
            if (item.value === undefined) {
                continue;
            }
            const target = field(item.fieldId);
            const input = ConditionInput.fromValue(target, item.operator, item.value);
            expect(ConditionInput.toValue(target, item.operator, input), item.name).toEqual(
                item.value
            );
        }
    });
});
