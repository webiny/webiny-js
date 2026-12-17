import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { FieldPath } from "~/shared/FieldPath.js";

const paths = (...encoded: string[]): FieldPath[] => encoded.map(path => FieldPath.parse(path));

describe("FieldPath", () => {
    describe("encoding", () => {
        it("joins field segments with dots", () => {
            const path = FieldPath.root().withField("author").withField("name");

            expect(path.toString()).toBe("author.name");
        });

        it("attaches an item segment without a separator", () => {
            const path = FieldPath.root().withField("sections").withItem("aaaaaaaaaaaa");

            expect(path.toString()).toBe("sections#aaaaaaaaaaaa");
        });

        it("attaches an index segment without a separator", () => {
            expect(FieldPath.root().withField("tags").withIndex(2).toString()).toBe("tags[2]");
        });

        it("encodes a deep mixed path", () => {
            const path = FieldPath.root()
                .withField("sections")
                .withItem("aaaaaaaaaaaa")
                .withField("blocks")
                .withIndex(1)
                .withField("title");

            expect(path.toString()).toBe("sections#aaaaaaaaaaaa.blocks[1].title");
        });

        it("encodes the root as an empty string", () => {
            expect(FieldPath.root().toString()).toBe("");
            expect(FieldPath.root().isRoot()).toBe(true);
        });

        it("rejects a segment carrying a separator character", () => {
            expect(() => FieldPath.root().withField("a.b")).toThrow(/separator character/);
            expect(() => FieldPath.root().withItem("a#b")).toThrow(/separator character/);
        });

        it("prefers an item's id to its position", () => {
            const sections = FieldPath.root().withField("sections");

            expect(sections.withListItem("aaaaaaaaaaaa", 0).toString()).toBe(
                "sections#aaaaaaaaaaaa"
            );
            expect(sections.withListItem(undefined, 0).toString()).toBe("sections[0]");
            expect(sections.withListItem("", 0).toString()).toBe("sections[0]");
        });

        it("falls back to an item's position when its id holds a separator", () => {
            // Item ids are data: an import can write any string, and that must not abort a diff.
            const sections = FieldPath.root().withField("sections");

            for (const id of ["a.b", "a#b", "a[1]", "]"]) {
                expect(sections.withListItem(id, 2).toString()).toBe("sections[2]");
            }
        });
    });

    describe("parsing", () => {
        it("splits a deep mixed path into its segments", () => {
            expect(FieldPath.parse("sections#aaaaaaaaaaaa.blocks[1].title").segments).toEqual([
                { kind: "field", fieldId: "sections" },
                { kind: "item", id: "aaaaaaaaaaaa" },
                { kind: "field", fieldId: "blocks" },
                { kind: "index", index: 1 },
                { kind: "field", fieldId: "title" }
            ]);
        });

        it("round-trips through toString", () => {
            const encoded = "sections#aaaaaaaaaaaa.blocks[1].title";

            expect(FieldPath.parse(encoded).toString()).toBe(encoded);
        });

        it("returns the root for an empty path", () => {
            expect(FieldPath.parse("").segments).toEqual([]);
        });

        it("lists only the field ids", () => {
            expect(FieldPath.parse("sections#aaa.blocks[1].title").fieldIds()).toEqual([
                "sections",
                "blocks",
                "title"
            ]);
        });
    });

    describe("commonParent", () => {
        it("returns the path itself for a single path", () => {
            expect(FieldPath.commonParent(paths("a.b.c")).toString()).toBe("a.b.c");
        });

        it("finds the shared parent of sibling fields", () => {
            expect(FieldPath.commonParent(paths("author.name", "author.email")).toString()).toBe(
                "author"
            );
        });

        it("finds the shared parent inside an identified item", () => {
            const parent = FieldPath.commonParent(
                paths(
                    "sections#aaaaaaaaaaaa.blocks[0].title",
                    "sections#aaaaaaaaaaaa.blocks[1].title"
                )
            );

            expect(parent.toString()).toBe("sections#aaaaaaaaaaaa.blocks");
        });

        it("stops at the item boundary when items differ", () => {
            const parent = FieldPath.commonParent(
                paths("sections#aaaaaaaaaaaa.title", "sections#bbbbbbbbbbbb.title")
            );

            expect(parent.toString()).toBe("sections");
        });

        it("returns the whole target when paths share no prefix", () => {
            expect(FieldPath.commonParent(paths("title", "body")).isRoot()).toBe(true);
        });

        it("returns the whole target for no paths at all", () => {
            expect(FieldPath.commonParent([]).isRoot()).toBe(true);
        });

        it("does not treat a prefix of a field name as a shared segment", () => {
            // "authorName" and "author" share a string prefix but no path segment.
            expect(FieldPath.commonParent(paths("authorName.x", "author.x")).toString()).toBe("");
        });
    });

    describe("describe", () => {
        it("names the containing fields without the leaf", () => {
            expect(FieldPath.parse("pageBody.testimonials.heading").describe()).toEqual({
                ancestors: ["Page body", "Testimonials"],
                endsAtListItem: false
            });
        });

        it("gives the one-based position of a positional item", () => {
            expect(FieldPath.parse("sections[2].title").describe()).toEqual({
                ancestors: ["Sections"],
                position: 3,
                endsAtListItem: false
            });
        });

        it("gives no position for an identified item, whose place may have moved", () => {
            expect(FieldPath.parse("sections#aaa.title").describe().position).toBeUndefined();
        });

        it("keeps the list as an ancestor when the path ends at one of its items", () => {
            expect(FieldPath.parse("pageBody.sections#aaa").describe()).toEqual({
                ancestors: ["Page body", "Sections"],
                endsAtListItem: true
            });
        });
    });

    describe("toReadable", () => {
        it("joins the ancestors and the captured label", () => {
            expect(FieldPath.parse("pageBody.testimonials.heading").toReadable("Heading")).toBe(
                "Page body › Testimonials › Heading"
            );
        });

        it("names the leaf from its id when no label was captured", () => {
            expect(FieldPath.parse("pageBody.heroHeadline").toReadable("  ")).toBe(
                "Page body › Hero headline"
            );
        });

        it("is just the label for a top-level field", () => {
            expect(FieldPath.parse("title").toReadable("Title")).toBe("Title");
        });
    });
});
