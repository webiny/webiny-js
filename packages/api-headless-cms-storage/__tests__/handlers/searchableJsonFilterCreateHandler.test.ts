import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { createSearchableJsonFilterCreateHandler } from "~/handlers/searchableJsonFilterCreateHandler";
import type { FieldFilterCreateRegistry } from "~/features/fieldFilterCreate/abstractions";

const valueFilterRegistry = {
    get: (operation: string) => ({ operation }),
    getAll: () => []
};

interface CreateParams {
    value: unknown;
    parents?: string[];
    operation?: string;
    negate?: boolean;
}

const create = ({
    value,
    parents = ["values"],
    operation = "eq",
    negate = false
}: CreateParams) => {
    const handler = createSearchableJsonFilterCreateHandler();
    const field = {
        fieldId: "info",
        type: "searchable-json",
        parents: parents.map(fieldId => ({ fieldId })),
        createPath: () => [...parents, "info"].join(".")
    };
    const result = handler.create({
        key: "info",
        value,
        field,
        operation,
        negate,
        valueFilterRegistry
    } as unknown as FieldFilterCreateRegistry.Params);
    return result as FieldFilterCreateRegistry.Result[];
};

const summarize = (results: FieldFilterCreateRegistry.Result[]) => {
    return results.map(item => ({
        path: item.path,
        operation: item.filter.operation,
        negate: item.negate,
        compareValue: item.compareValue
    }));
};

describe("searchable JSON filter create handler", () => {
    it("should read a key with an underscore as an equality on the whole key", () => {
        const results = create({ value: { first_name: "John" } });
        expect(summarize(results)).toEqual([
            { path: "values.info.first_name", operation: "eq", negate: false, compareValue: "John" }
        ]);
    });

    it("should read an unknown suffix as an equality on the whole key", () => {
        const results = create({ value: { title_is: "x" } });
        expect(summarize(results)).toEqual([
            { path: "values.info.title_is", operation: "eq", negate: false, compareValue: "x" }
        ]);
    });

    it("should read the operator and negation from the key", () => {
        const results = create({ value: { "a.age_not_gte": 5, nickname_contains: "jo" } });
        expect(summarize(results)).toEqual([
            { path: "values.info.a.age", operation: "gte", negate: true, compareValue: 5 },
            {
                path: "values.info.nickname",
                operation: "contains",
                negate: false,
                compareValue: "jo"
            }
        ]);
    });

    it("should read null as an equality with null", () => {
        const results = create({ value: { title: null, name_not: null } });
        expect(summarize(results)).toEqual([
            { path: "values.info.title", operation: "eq", negate: false, compareValue: null },
            { path: "values.info.name", operation: "eq", negate: true, compareValue: null }
        ]);
    });

    it("should add no filter for an empty object", () => {
        expect(create({ value: {} })).toEqual([]);
    });

    it("should throw for an operator on the field", () => {
        expect(() => create({ value: { title: "x" }, operation: "contains" })).toThrow(
            "Put the operator on the key, for example `info: { title_contains: ... }`."
        );
    });

    it("should throw for a negation on the field", () => {
        expect(() => create({ value: { title: "x" }, negate: true })).toThrow(
            "Put the operator on the key, for example `info: { title_contains: ... }`."
        );
    });

    it("should throw when the value is not an object", () => {
        expect(() => create({ value: "x" })).toThrow(`takes an object`);
    });

    it("should throw for a forbidden key", () => {
        expect(() => create({ value: { "a.__proto__.b": 1 } })).toThrow(`is not allowed`);
    });

    it("should build the path from the field parents", () => {
        const results = create({
            value: { "exif.Make": "Canon" },
            parents: ["values", "metadata"]
        });
        expect(summarize(results)).toEqual([
            {
                path: "values.metadata.info.exif.Make",
                operation: "eq",
                negate: false,
                compareValue: "Canon"
            }
        ]);
    });
});
