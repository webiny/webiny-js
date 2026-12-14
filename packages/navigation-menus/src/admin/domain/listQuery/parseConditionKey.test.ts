import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { QueryField } from "./QueryField.js";
import { parseConditionKey } from "./parseConditionKey.js";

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

describe("parseConditionKey", () => {
    it("reads an exact field id as eq", () => {
        expect(parseConditionKey("title", FIELDS)).toEqual({
            fieldId: "title",
            operator: "eq",
            unavailable: null
        });
    });

    it("prefers the exact field id over the suffix list", () => {
        expect(parseConditionKey("size_in", FIELDS)).toEqual({
            fieldId: "size_in",
            operator: "eq",
            unavailable: null
        });
    });

    it("matches suffixes longest first against known fields", () => {
        expect(parseConditionKey("size_not_in", FIELDS)).toEqual({
            fieldId: "size",
            operator: "not_in",
            unavailable: null
        });
        expect(parseConditionKey("price_gte", FIELDS)).toEqual({
            fieldId: "price",
            operator: "gte",
            unavailable: null
        });
    });

    it("marks an operator the field does not offer", () => {
        expect(parseConditionKey("title_not_contains", FIELDS)).toEqual({
            fieldId: "title",
            operator: "not_contains",
            unavailable: "operator"
        });
        expect(parseConditionKey("price", FIELDS)).toEqual({
            fieldId: "price",
            operator: "eq",
            unavailable: "operator"
        });
    });

    it("splits an unknown key with the server operator list", () => {
        expect(parseConditionKey("region_not_contains", FIELDS)).toEqual({
            fieldId: "region",
            operator: "not_contains",
            unavailable: "field"
        });
        expect(parseConditionKey("region", FIELDS)).toEqual({
            fieldId: "region",
            operator: "eq",
            unavailable: "field"
        });
    });
});
