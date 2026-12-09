import { describe, expect, it } from "vitest";
import { SearchableJsonCondition } from "~/domain/contentEntry/SearchableJsonCondition.js";

const parse = (value: unknown) => SearchableJsonCondition.from("info", value).leaves;

describe("SearchableJsonCondition", () => {
    it("treats a key with an unknown suffix as an equality on the whole key", () => {
        expect(parse({ title_is: "a" })).toEqual([
            { path: ["title_is"], operator: "eq", negate: false, value: "a" }
        ]);
        expect(parse({ first_name: "a" })).toEqual([
            { path: ["first_name"], operator: "eq", negate: false, value: "a" }
        ]);
    });

    it("uses _eq as the escape for keys that end in an operator name", () => {
        expect(parse({ price_in_eq: 5 })).toEqual([
            { path: ["price_in"], operator: "eq", negate: false, value: 5 }
        ]);
    });

    it("negates every operator", () => {
        expect(parse({ age_not_gte: 5 })).toEqual([
            { path: ["age"], operator: "gte", negate: true, value: 5 }
        ]);
        expect(parse({ nickname_not: "x" })).toEqual([
            { path: ["nickname"], operator: "eq", negate: true, value: "x" }
        ]);
        expect(parse({ nickname_not_startsWith: "x" })).toEqual([
            { path: ["nickname"], operator: "startsWith", negate: true, value: "x" }
        ]);
        expect(parse({ tag_not_in: ["a", "b"] })).toEqual([
            { path: ["tag"], operator: "in", negate: true, value: ["a", "b"] }
        ]);
    });

    it("reads nested objects and dotted keys the same way", () => {
        const nested = parse({ address: { street_startsWith: "1" } });
        const dotted = parse({ "address.street_startsWith": "1" });
        expect(nested).toEqual([
            { path: ["address", "street"], operator: "startsWith", negate: false, value: "1" }
        ]);
        expect(dotted).toEqual(nested);
    });

    it("reads between with exactly two values", () => {
        expect(parse({ age_between: [1, 2] })[0].value).toEqual([1, 2]);
    });

    it("is empty for {} and nested empty objects", () => {
        expect(SearchableJsonCondition.from("info", {}).isEmpty).toBe(true);
        expect(SearchableJsonCondition.from("info", { a: {} }).isEmpty).toBe(true);
        expect(SearchableJsonCondition.from("info", { a: 1 }).isEmpty).toBe(false);
    });

    it("keeps a null value", () => {
        expect(parse({ nickname: null })).toEqual([
            { path: ["nickname"], operator: "eq", negate: false, value: null }
        ]);
        expect(parse({ nickname_not: null })[0]).toMatchObject({ negate: true, value: null });
    });

    it("rejects a value that is not an object", () => {
        expect(() => SearchableJsonCondition.from("info", "x")).toThrow(
            /Put the operator on the key/
        );
        expect(() => SearchableJsonCondition.from("info", null)).toThrow(/takes an object/);
        expect(() => SearchableJsonCondition.from("info", [])).toThrow(/takes an object/);
    });

    it("uses the CMS where condition error code", () => {
        try {
            parse({ "a.__proto__.b": 1 });
            expect.unreachable();
        } catch (error: any) {
            expect(error.code).toBe("Cms/Entry/InvalidWhereCondition");
        }
    });

    it("rejects __proto__, constructor and prototype segments at any depth", () => {
        expect(() => parse(JSON.parse('{"__proto__": {}}'))).toThrow(/not allowed/);
        expect(() => parse({ constructor: 1 })).toThrow(/not allowed/);
        expect(() => parse({ a: { prototype: 1 } })).toThrow(/not allowed/);
        expect(() => parse({ "a.__proto__.b": 1 })).toThrow(/not allowed/);
        expect(() => parse({ constructor_in: [1] })).toThrow(/not allowed/);
    });

    it("leaves Object.prototype untouched", () => {
        expect(() => parse(JSON.parse('{"__proto__": {"polluted": 1}}'))).toThrow();
        expect(() => parse(JSON.parse('{"a": {"__proto__": {"polluted": 1}}}'))).toThrow();
        expect(({} as any).polluted).toBeUndefined();
    });

    it.each(['a"b', "a b", "a*", "a'b", "a;b", "a\\b", "a?b", "a%b"])(
        "rejects the segment %s",
        key => {
            expect(() => parse({ [key]: 1 })).toThrow(/may only contain/);
        }
    );

    it("rejects empty and too long segments", () => {
        expect(() => parse({ "a..b": 1 })).toThrow(/1 to 100 characters/);
        expect(() => parse({ ["a".repeat(101)]: 1 })).toThrow(/1 to 100 characters/);
        expect(parse({ ["a".repeat(100)]: 1 })).toHaveLength(1);
    });

    it("rejects a path with 11 segments", () => {
        const eleven = Array.from({ length: 11 }, (_, i) => `k${i}`).join(".");
        const ten = Array.from({ length: 10 }, (_, i) => `k${i}`).join(".");
        expect(() => parse({ [eleven]: 1 })).toThrow(/more than 10 segments/);
        expect(parse({ [ten]: 1 })).toHaveLength(1);
    });

    it("rejects 51 keys", () => {
        const fifty: Record<string, number> = {};
        for (let i = 0; i < 50; i++) {
            fifty[`k${i}`] = i;
        }
        expect(parse(fifty)).toHaveLength(50);
        expect(() => parse({ ...fifty, extra: 1 })).toThrow(/at most 50 keys/);
    });

    it("rejects an in with 101 values", () => {
        const values = Array.from({ length: 101 }, (_, i) => i);
        expect(() => parse({ a_in: values })).toThrow(/at most 100 values/);
        expect(() => parse({ a_not_in: values })).toThrow(/at most 100 values/);
        expect(parse({ a_in: values.slice(0, 100) })).toHaveLength(1);
    });

    it("counts nested empty objects toward the key cap", () => {
        const many: Record<string, unknown> = {};
        for (let i = 0; i < 51; i++) {
            many[`k${i}`] = {};
        }
        expect(() => parse(many)).toThrow(/at most 50 keys/);
    });

    it("reads positive leaves for contains, gt, lt, lte and not_between", () => {
        expect(parse({ a_contains: "x" })[0]).toMatchObject({
            operator: "contains",
            negate: false
        });
        expect(parse({ a_gt: 1 })[0]).toMatchObject({ operator: "gt", negate: false });
        expect(parse({ a_lt: "b" })[0]).toMatchObject({ operator: "lt", negate: false });
        expect(parse({ a_lte: 1 })[0]).toMatchObject({ operator: "lte", negate: false });
        expect(parse({ a_not_between: [1, 2] })[0]).toMatchObject({
            operator: "between",
            negate: true,
            value: [1, 2]
        });
    });

    it("skips undefined values and accepts an empty in", () => {
        expect(SearchableJsonCondition.from("info", { a: undefined }).isEmpty).toBe(true);
        expect(parse({ a_in: [] })[0]).toMatchObject({ operator: "in", value: [] });
    });

    it("rejects an empty key and a trailing dot", () => {
        expect(() => parse({ "": 1 })).toThrow(/1 to 100 characters/);
        expect(() => parse({ "a.": 1 })).toThrow(/1 to 100 characters/);
    });

    it("rejects non-plain objects as values", () => {
        expect(() => parse({ a: new Date() })).toThrow(/must be a string/);
        expect(() => parse({ a: new Map() })).toThrow(/must be a string/);
        expect(() => parse({ a: new (class Foo {})() })).toThrow(/must be a string/);
        expect(parse({ a: Object.create(null) })).toEqual([]);
    });

    it("types values per operator", () => {
        expect(() => parse({ a_contains: 1 })).toThrow(/takes a string/);
        expect(() => parse({ a_not_startsWith: null })).toThrow(/takes a string/);
        expect(() => parse({ a_gt: null })).toThrow(/numbers or strings/);
        expect(() => parse({ a_lte: true })).toThrow(/numbers or strings/);
        expect(() => parse({ a_between: [1, null] })).toThrow(/numbers or strings/);
        expect(() => parse({ a_between: [true, 2] })).toThrow(/numbers or strings/);
        expect(parse({ a_between: ["a", "b"] })).toHaveLength(1);
    });

    it("rejects a between without exactly 2 values", () => {
        expect(() => parse({ a_between: [1] })).toThrow(/exactly 2 values/);
        expect(() => parse({ a_not_between: [1, 2, 3] })).toThrow(/exactly 2 values/);
    });

    it("takes arrays only for in and between", () => {
        expect(() => parse({ a: [1] })).toThrow(/must be a string/);
        expect(() => parse({ a_in: 1 })).toThrow(/takes an array/);
        expect(() => parse({ a_between: 1 })).toThrow(/takes an array/);
    });

    it("rejects values that are not string, number, boolean or null", () => {
        expect(() => parse({ a_in: [{ b: 1 }] })).toThrow(/must be a string/);
        expect(() => parse({ a: Number.NaN })).toThrow(/must be a string/);
        expect(() => parse({ a: Number.POSITIVE_INFINITY })).toThrow(/must be a string/);
        expect(() => parse({ a: () => 1 })).toThrow(/must be a string/);
    });

    it("caps string values at 256 characters for every operator", () => {
        const ok = "a".repeat(256);
        const long = "a".repeat(257);
        expect(parse({ a: ok })).toHaveLength(1);
        expect(() => parse({ a: long })).toThrow(/at most 256 characters/);
        expect(() => parse({ a_in: [long] })).toThrow(/at most 256 characters/);
        expect(() => parse({ a_contains: long })).toThrow(/at most 256 characters/);
        expect(() => parse({ a_startsWith: long })).toThrow(/at most 256 characters/);
        expect(() => parse({ a_gt: long })).toThrow(/at most 256 characters/);
        expect(() => parse({ a_between: [ok, long] })).toThrow(/at most 256 characters/);
    });

    it("names the segment index and a truncated segment in segment errors", () => {
        const bad = `a\nb${"x".repeat(500)}`;
        try {
            parse({ [`ok.${bad}`]: 1 });
            expect.unreachable();
        } catch (error: any) {
            expect(error.message).toContain("segment 2");
            expect(error.message).not.toContain("\n");
            expect(error.message.length).toBeLessThan(400);
        }
    });

    it("strips Unicode line separators and bidi controls from segment errors", () => {
        const bad = "a\u2028b\u2029c\u202ed\u2066e";
        try {
            parse({ [bad]: 1 });
            expect.unreachable();
        } catch (error: any) {
            expect(error.message).toContain("abcde");
            expect(error.message).not.toMatch(/[\u2028\u2029\u202a-\u202e\u2066-\u2069]/);
        }
    });

    it("does not echo the caller value or a whole long key path in the error data", () => {
        const key = `${"a".repeat(100)}.${"b".repeat(100)}.has space`;
        try {
            parse({ [key]: "secret-value", other: "another" });
            expect.unreachable();
        } catch (error: any) {
            const serialized = JSON.stringify(error.data);
            expect(serialized).not.toContain("secret-value");
            expect(serialized).not.toContain("another");
            expect(error.data.where.fieldId).toBe("info");
            expect(error.data.where.key.length).toBeLessThanOrEqual(100);
        }
    });

    it("rejects empty and whitespace-only contains and startsWith", () => {
        expect(() => parse({ a_contains: "" })).toThrow(/non-empty/);
        expect(() => parse({ a_contains: "   " })).toThrow(/non-empty/);
        expect(() => parse({ a_startsWith: "" })).toThrow(/non-empty/);
        expect(() => parse({ a_not_startsWith: " \t" })).toThrow(/non-empty/);
        expect(parse({ a_contains: " x " })).toHaveLength(1);
    });

    it("rejects null inside in and not_in", () => {
        expect(() => parse({ a_in: ["x", null] })).toThrow(/null/);
        expect(() => parse({ a_not_in: [null] })).toThrow(/null/);
    });

    it("throws one message for an operator on the field", () => {
        const message = "Put the operator on the key, for example `info: { title_contains: ... }`.";
        expect(() =>
            SearchableJsonCondition.assertNoFieldOperator("info", "contains", false)
        ).toThrow(message);
        expect(() => SearchableJsonCondition.assertNoFieldOperator("info", "eq", true)).toThrow(
            message
        );
        expect(() =>
            SearchableJsonCondition.assertNoFieldOperator("info", "eq", false)
        ).not.toThrow();
    });
});
