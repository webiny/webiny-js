import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ListQueryDescription } from "./ListQueryDescription.js";

describe("ListQueryDescription.parse", () => {
    it("parses fields, options and maxLimit, without emptyOperators", () => {
        const data = {
            fields: [
                {
                    id: "category",
                    label: "Category",
                    valueType: "choice",
                    operators: ["eq", "in"],
                    sortable: true,
                    options: [{ label: "Energy", value: "energy" }]
                },
                {
                    id: "price",
                    label: "Price",
                    valueType: "number",
                    operators: ["gte"],
                    sortable: true
                }
            ],
            maxLimit: 100
        };

        expect(ListQueryDescription.parse(data)).toEqual({
            fields: [
                {
                    id: "category",
                    label: "Category",
                    valueType: "choice",
                    operators: ["eq", "in"],
                    sortable: true,
                    options: [{ label: "Energy", value: "energy" }]
                },
                {
                    id: "price",
                    label: "Price",
                    valueType: "number",
                    operators: ["gte"],
                    sortable: true
                }
            ],
            maxLimit: 100
        });
    });

    it("leaves out fields that do not parse", () => {
        const data = {
            fields: [
                { id: "a", label: "A", valueType: "geo", operators: [], sortable: false },
                { id: "b", label: "B", valueType: "text", operators: "eq", sortable: false },
                {
                    id: "c",
                    label: "C",
                    valueType: "choice",
                    operators: [],
                    sortable: false,
                    options: [{}]
                },
                null,
                { id: "d", label: "D", valueType: "date", operators: [], sortable: true }
            ],
            maxLimit: 50
        };

        expect(ListQueryDescription.parse(data).fields.map(field => field.id)).toEqual(["d"]);
    });

    it("keeps a date-only field", () => {
        const field = {
            id: "publishDate",
            label: "Publish date",
            valueType: "dateOnly",
            operators: ["eq", "lt"],
            sortable: true
        };

        expect(ListQueryDescription.parse({ fields: [field], maxLimit: 10 }).fields).toEqual([
            field
        ]);
    });

    it("fails closed on a wrong shape", () => {
        expect(ListQueryDescription.parse(null)).toEqual({ fields: [], maxLimit: 0 });
        expect(ListQueryDescription.parse({ fields: {}, maxLimit: "10" })).toEqual({
            fields: [],
            maxLimit: 0
        });
        expect(ListQueryDescription.parse({ fields: [], maxLimit: 2.5 })).toEqual({
            fields: [],
            maxLimit: 0
        });
    });
});
