import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ContentHash } from "~/api/domain/ContentHash.js";

const hash = (value: unknown): string => ContentHash.of(value).toString();

/*
 * These hashes never leave the differ. What matters is that two value trees hashed within one save
 * agree exactly when they mean the same thing: that is what lets the differ skip a subtree, and
 * what lets `ContentHasher` recognise an item that reappeared under a new id.
 */
describe("ContentHash", () => {
    describe("a value is hashed whole", () => {
        it("keeps _id, which only the model can say is identity", () => {
            // A json field holding `_id` is data: changing it is a change.
            expect(hash({ _id: "a", name: "x" })).not.toBe(hash({ _id: "b", name: "x" }));
        });

        it("still separates different content", () => {
            expect(hash({ _id: "a", t: "x" })).not.toBe(hash({ _id: "a", t: "y" }));
        });

        it("leaves a Date intact rather than recursing into it", () => {
            const one = { when: new Date("2026-01-01T00:00:00.000Z") };
            const other = { when: new Date("2026-01-02T00:00:00.000Z") };

            expect(hash(one)).not.toBe(hash(other));
        });
    });

    describe("composed hashes", () => {
        const fields = (entries: Record<string, unknown>) => {
            const hashes = new Map<string, ContentHash>();
            for (const [fieldId, value] of Object.entries(entries)) {
                hashes.set(fieldId, ContentHash.of(value));
            }
            return hashes;
        };

        it("agrees for equal field hashes in any order", () => {
            const one = ContentHash.ofBlock(fields({ a: 1, b: "x" }));
            const other = ContentHash.ofBlock(fields({ b: "x", a: 1 }));

            expect(one.equals(other)).toBe(true);
        });

        it("treats a block whose fields are all absent as absent", () => {
            expect(ContentHash.ofBlock(fields({ a: "", b: [] })).isAbsent()).toBe(true);
            expect(
                ContentHash.ofBlock(fields({ a: "", b: "x" })).equals(
                    ContentHash.ofBlock(fields({ b: "x" }))
                )
            ).toBe(true);
        });

        it("keeps a block that names a template, since adding an empty block is a change", () => {
            const hero = ContentHash.ofBlock(fields({}), "hero");

            expect(hero.isAbsent()).toBe(false);
            expect(hero.equals(ContentHash.ofBlock(fields({}), "text"))).toBe(false);
        });

        it("treats an empty list as absent and keeps absent items in place", () => {
            const absent = ContentHash.absent();
            const x = ContentHash.of("x");

            expect(ContentHash.ofList([]).isAbsent()).toBe(true);
            expect(ContentHash.ofList([absent, x]).equals(ContentHash.ofList([x]))).toBe(false);
            expect(ContentHash.ofList([absent, x]).equals(ContentHash.ofList([x, absent]))).toBe(
                false
            );
        });

        it("never equals a value's hash", () => {
            expect(ContentHash.ofList([ContentHash.of("x")]).equals(ContentHash.of(["x"]))).toBe(
                false
            );
        });
    });

    describe("determinism", () => {
        it("hashes the same value to the same digest", () => {
            expect(ContentHash.of("hello").equals(ContentHash.of("hello"))).toBe(true);
        });

        it("ignores key order", () => {
            expect(hash({ b: 2, a: 1 })).toBe(hash({ a: 1, b: 2 }));
        });

        it("ignores nested key order", () => {
            expect(hash({ outer: { y: 2, x: 1 }, top: "v" })).toBe(
                hash({ top: "v", outer: { x: 1, y: 2 } })
            );
        });

        it("hashes a deeply nested value stably", () => {
            const build = () => ({
                sections: [{ blocks: [{ body: "x", count: 2 }] }]
            });

            expect(hash(build())).toBe(hash(build()));
        });
    });

    describe("normalisation carries through to the digest", () => {
        it("agrees across undefined, null and empty string", () => {
            const expected = hash(null);

            expect(hash(undefined)).toBe(expected);
            expect(hash("")).toBe(expected);
        });

        it("agrees between a cleared field and an absent field", () => {
            expect(hash({ a: "kept", b: "" })).toBe(hash({ a: "kept" }));
        });

        it("agrees across number spellings", () => {
            expect(hash(1)).toBe(hash(1.0));
            expect(hash(-0)).toBe(hash(0));
        });

        it("agrees for equal dates held in different instances", () => {
            const iso = "2026-09-10T08:30:00.000Z";

            expect(hash(new Date(iso))).toBe(hash(new Date(iso)));
        });
    });

    describe("discrimination", () => {
        it("separates different values", () => {
            expect(ContentHash.of("a").equals(ContentHash.of("b"))).toBe(false);
        });

        it("separates a numeric string from a number", () => {
            expect(hash("1")).not.toBe(hash(1));
        });

        it("separates a boolean from its string spelling", () => {
            expect(hash(true)).not.toBe(hash("true"));
        });

        it("separates reordered lists", () => {
            expect(hash(["a", "b"])).not.toBe(hash(["b", "a"]));
        });

        it("agrees across an empty list, an empty object and no value", () => {
            expect(hash([])).toBe(hash(null));
            expect(hash({})).toBe(hash(null));
        });

        it("separates a nested change deep in a subtree", () => {
            // The differ relies on this to avoid skipping a subtree that did change.
            const one = { s: [{ blocks: [{ body: "x" }] }] };
            const other = { s: [{ blocks: [{ body: "y" }] }] };

            expect(hash(one)).not.toBe(hash(other));
        });
    });

    describe("digest shape", () => {
        it("is 32 lowercase hex characters", () => {
            expect(hash("anything")).toMatch(/^[0-9a-f]{32}$/);
        });
    });
});
