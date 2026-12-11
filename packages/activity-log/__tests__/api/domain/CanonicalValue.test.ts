import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CanonicalValue } from "~/api/domain/CanonicalValue.js";

const form = (value: unknown): string => CanonicalValue.of(value).toString();

describe("CanonicalValue", () => {
    describe("absent-equivalent values collapse", () => {
        it("treats undefined, null and empty string as one value", () => {
            const expected = form(null);

            expect(form(undefined)).toBe(expected);
            expect(form("")).toBe(expected);
            expect(CanonicalValue.of("").isAbsent()).toBe(true);
        });

        it("drops object keys whose value is absent-equivalent", () => {
            const empty = form({});

            expect(form({ title: "" })).toBe(empty);
            expect(form({ title: null })).toBe(empty);
            expect(form({ title: undefined })).toBe(empty);
        });

        it("agrees between a cleared field and a missing field", () => {
            // The admin form sends "", a GraphQL write sends null, and a shallow merge can drop the
            // key altogether. None of the three is a content change.
            expect(form({ a: "kept", b: "" })).toBe(form({ a: "kept" }));
        });

        it("keeps absent-equivalent items in an array, because removing one shifts every index", () => {
            expect(form(["a", null, "b"])).not.toBe(form(["a", "b"]));
            expect(form(["a", [], "b"])).not.toBe(form(["a", "b"]));
        });

        it("treats an empty list as absent", () => {
            // A field added to the model later is missing on older revisions and `[]` once saved
            // with its default.
            expect(CanonicalValue.of([]).isAbsent()).toBe(true);
            expect(form({ tags: [] })).toBe(form({}));
        });

        it("treats an object holding nothing as absent", () => {
            expect(CanonicalValue.of({}).isAbsent()).toBe(true);
            expect(CanonicalValue.of({ title: "", tags: [] }).isAbsent()).toBe(true);
            expect(form({ author: { name: "" } })).toBe(form({}));
        });
    });

    describe("key order", () => {
        it("does not depend on insertion order", () => {
            const one = { alpha: 1, beta: 2, gamma: 3 };
            const other = { gamma: 3, alpha: 1, beta: 2 };

            expect(CanonicalValue.of(one).equals(CanonicalValue.of(other))).toBe(true);
        });

        it("does not depend on nested insertion order", () => {
            const one = { outer: { x: true, y: false }, top: "v" };
            const other = { top: "v", outer: { y: false, x: true } };

            expect(form(one)).toBe(form(other));
        });
    });

    describe("numbers", () => {
        it("gives an integer and its float spelling the same form", () => {
            expect(form(1)).toBe(form(1.0));
        });

        it("normalises negative zero", () => {
            expect(form(-0)).toBe(form(0));
        });

        it("treats non-finite numbers as absent, since they cannot round-trip through storage", () => {
            const absent = form(null);

            expect(form(Number.NaN)).toBe(absent);
            expect(form(Number.POSITIVE_INFINITY)).toBe(absent);
            expect(form(Number.NEGATIVE_INFINITY)).toBe(absent);
        });

        it("distinguishes genuinely different numbers", () => {
            expect(form(1)).not.toBe(form(2));
            expect(form(1.5)).not.toBe(form(1.05));
        });
    });

    describe("type tagging", () => {
        it("does not confuse a numeric string with a number", () => {
            expect(form("1")).not.toBe(form(1));
        });

        it("does not confuse a boolean with its string spelling", () => {
            expect(form(true)).not.toBe(form("true"));
        });

        it("does not confuse a list with an object", () => {
            expect(form(["a"])).not.toBe(form({ 0: "a" }));
        });

        it("does not let a crafted string impersonate a structure", () => {
            expect(form({ a: 'o{"b":s"c"}' })).not.toBe(form({ a: { b: "c" } }));
        });
    });

    describe("arrays", () => {
        it("is order sensitive", () => {
            expect(form(["a", "b"])).not.toBe(form(["b", "a"]));
        });

        it("is stable for equal arrays", () => {
            expect(form([1, "two", true])).toBe(form([1, "two", true]));
        });
    });

    describe("dates", () => {
        it("does not depend on the Date instance", () => {
            const iso = "2026-09-10T08:30:00.000Z";

            expect(form(new Date(iso))).toBe(form(new Date(iso)));
        });

        it("distinguishes a Date from its ISO string", () => {
            const iso = "2026-09-10T08:30:00.000Z";

            expect(form(new Date(iso))).not.toBe(form(iso));
        });

        it("treats an invalid Date as absent", () => {
            expect(form(new Date("not a date"))).toBe(form(null));
        });
    });

    describe("determinism", () => {
        it("produces the same form for a deeply nested value every time", () => {
            const build = () => ({
                sections: [
                    {
                        _id: "aaaaaaaaaaaa",
                        title: "One",
                        blocks: [{ _id: "bbbbbbbbbbbb", body: "text", count: 3 }]
                    }
                ],
                published: false
            });

            expect(form(build())).toBe(form(build()));
        });
    });
});
