import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { QueryField } from "./QueryField.js";
import { ConditionKey } from "./ConditionKey.js";

const FIELDS: QueryField[] = [
    {
        id: "title",
        label: "Title",
        valueType: "text",
        operators: ["eq", "contains"],
        sortable: true
    },
    {
        id: "price",
        label: "Price",
        valueType: "number",
        operators: ["gte", "between"],
        sortable: true
    },
    // An id that ends like an operator suffix: the exact id wins.
    { id: "size_in", label: "Size in", valueType: "text", operators: ["eq"], sortable: false },
    { id: "size", label: "Size", valueType: "text", operators: ["not_in"], sortable: false }
];

describe("ConditionKey.parse", () => {
    it("reads an exact field id as eq", () => {
        expect(ConditionKey.parse("title", FIELDS)).toEqual({
            fieldId: "title",
            operator: "eq",
            unavailable: null
        });
    });

    it("prefers the exact field id over the suffix list", () => {
        expect(ConditionKey.parse("size_in", FIELDS)).toEqual({
            fieldId: "size_in",
            operator: "eq",
            unavailable: null
        });
    });

    it("matches suffixes longest first against known fields", () => {
        expect(ConditionKey.parse("size_not_in", FIELDS)).toEqual({
            fieldId: "size",
            operator: "not_in",
            unavailable: null
        });
        expect(ConditionKey.parse("price_gte", FIELDS)).toEqual({
            fieldId: "price",
            operator: "gte",
            unavailable: null
        });
    });

    it("marks an operator the field does not offer", () => {
        expect(ConditionKey.parse("title_not_contains", FIELDS)).toEqual({
            fieldId: "title",
            operator: "not_contains",
            unavailable: "operator"
        });
        expect(ConditionKey.parse("price", FIELDS)).toEqual({
            fieldId: "price",
            operator: "eq",
            unavailable: "operator"
        });
    });

    it("splits an unknown key with the server operator list", () => {
        expect(ConditionKey.parse("region_not_contains", FIELDS)).toEqual({
            fieldId: "region",
            operator: "not_contains",
            unavailable: "field"
        });
        expect(ConditionKey.parse("region", FIELDS)).toEqual({
            fieldId: "region",
            operator: "eq",
            unavailable: "field"
        });
    });
});
