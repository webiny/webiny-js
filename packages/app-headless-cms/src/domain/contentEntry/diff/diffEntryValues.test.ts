import { describe, expect, it } from "vitest";
import type { CmsModelField } from "~/types.js";
import { diffEntryValues } from "./diffEntryValues.js";

const field = (fieldId: string, type: string, extra: Partial<CmsModelField> = {}) =>
    ({
        id: fieldId,
        fieldId,
        type,
        label: fieldId,
        renderer: { name: "" },
        ...extra
    }) as CmsModelField;

const fields: CmsModelField[] = [
    field("title", "text"),
    field("price", "number"),
    field("tags", "text", { list: true }),
    field("body", "rich-text"),
    field("author", "ref"),
    field("related", "ref", { list: true }),
    field("seo", "object", {
        settings: { fields: [field("metaTitle", "text"), field("noIndex", "boolean")] }
    }),
    field("variants", "object", {
        list: true,
        settings: { fields: [field("sku", "text"), field("stock", "number")] }
    }),
    field("hero", "dynamicZone", {
        settings: {
            templates: [
                { id: "banner", fields: [field("heading", "text")] },
                { id: "video", fields: [field("url", "text")] }
            ] as any
        }
    }),
    field("content", "dynamicZone", {
        list: true,
        settings: {
            templates: [
                { id: "text", fields: [field("text", "text")] },
                { id: "quote", fields: [field("quote", "text"), field("by", "text")] }
            ] as any
        }
    })
];

const entries = (diff: ReturnType<typeof diffEntryValues>) => ({
    current: Object.fromEntries(diff.current),
    baseline: Object.fromEntries(diff.baseline)
});

describe("diffEntryValues", () => {
    it("finds no changes in equal values", () => {
        const values = {
            title: "A",
            tags: ["x"],
            seo: { _id: "s", metaTitle: "M" },
            variants: [{ _id: "v1", sku: "1" }]
        };
        const diff = diffEntryValues(fields, values, structuredClone(values));
        expect(diff.hasChanges).toBe(false);
        expect(entries(diff)).toEqual({ current: {}, baseline: {} });
    });

    it("marks changed top level fields on both sides", () => {
        const diff = diffEntryValues(fields, { title: "A", price: 1 }, { title: "B", price: 1 });
        expect(diff.hasChanges).toBe(true);
        expect(entries(diff)).toEqual({
            current: { title: "changed" },
            baseline: { title: "changed" }
        });
    });

    it("treats null, undefined, empty string and empty list as the same", () => {
        const diff = diffEntryValues(
            fields,
            { title: null, tags: [], body: undefined },
            { title: "", tags: null }
        );
        expect(diff.hasChanges).toBe(false);
    });

    it("compares a list of primitives as a whole", () => {
        const diff = diffEntryValues(fields, { tags: ["a", "b"] }, { tags: ["b", "a"] });
        expect(entries(diff).current).toEqual({ tags: "changed" });
    });

    it("compares rich text as a whole", () => {
        const before = { body: { root: { children: [{ text: "Hello" }] } } };
        const after = { body: { root: { children: [{ text: "Hello!" }] } } };
        expect(entries(diffEntryValues(fields, before, after)).current).toEqual({
            body: "changed"
        });
        expect(diffEntryValues(fields, before, structuredClone(before)).hasChanges).toBe(false);
    });

    it("ignores the revision of a referenced entry", () => {
        const diff = diffEntryValues(
            fields,
            {
                author: { modelId: "author", id: "a1#0001" },
                related: [{ modelId: "p", id: "p1#0001" }]
            },
            {
                author: { modelId: "author", id: "a1#0003", entryId: "a1" },
                related: [{ modelId: "p", id: "p1#0002" }]
            }
        );
        expect(diff.hasChanges).toBe(false);
    });

    it("marks a reference to another entry", () => {
        const diff = diffEntryValues(
            fields,
            { author: { modelId: "author", id: "a1#0001" } },
            { author: { modelId: "author", id: "a2#0001" } }
        );
        expect(entries(diff).current).toEqual({ author: "changed" });
    });

    it("marks the changed field inside a single object", () => {
        const diff = diffEntryValues(
            fields,
            { seo: { _id: "s", metaTitle: "Old", noIndex: false } },
            { seo: { _id: "s", metaTitle: "New", noIndex: false } }
        );
        expect(entries(diff)).toEqual({
            current: { "seo.metaTitle": "changed" },
            baseline: { "seo.metaTitle": "changed" }
        });
    });

    it("ignores values of fields the model does not have", () => {
        const diff = diffEntryValues(fields, { removedField: 1 }, { removedField: 2 });
        expect(diff.hasChanges).toBe(false);
    });

    describe("object lists", () => {
        it("marks a changed field inside a matched item", () => {
            const diff = diffEntryValues(
                fields,
                { variants: [{ _id: "a", sku: "1", stock: 1 }] },
                { variants: [{ _id: "a", sku: "1", stock: 2 }] }
            );
            expect(entries(diff)).toEqual({
                current: { "variants.0.stock": "changed" },
                baseline: { "variants.0.stock": "changed" }
            });
        });

        it("marks an added item", () => {
            const diff = diffEntryValues(
                fields,
                { variants: [{ _id: "a", sku: "1" }] },
                {
                    variants: [
                        { _id: "a", sku: "1" },
                        { _id: "b", sku: "2" }
                    ]
                }
            );
            expect(entries(diff)).toEqual({ current: { "variants.1": "added" }, baseline: {} });
        });

        it("marks a removed item on the baseline and the list on the current side", () => {
            const diff = diffEntryValues(
                fields,
                {
                    variants: [
                        { _id: "a", sku: "1" },
                        { _id: "b", sku: "2" }
                    ]
                },
                { variants: [{ _id: "b", sku: "2" }] }
            );
            expect(entries(diff)).toEqual({
                current: { variants: "removed" },
                baseline: { "variants.0": "removed" }
            });
        });

        it("marks only the item that moved, at its index on each side", () => {
            const item = (id: string) => ({ _id: id, sku: id });
            const diff = diffEntryValues(
                fields,
                { variants: [item("a"), item("b"), item("c"), item("d")] },
                { variants: [item("b"), item("c"), item("d"), item("a")] }
            );
            expect(entries(diff)).toEqual({
                current: { "variants.3": "moved" },
                baseline: { "variants.0": "moved" }
            });
        });

        it("compares the fields of a moved item at its new index", () => {
            const diff = diffEntryValues(
                fields,
                {
                    variants: [
                        { _id: "a", sku: "1" },
                        { _id: "b", sku: "2" }
                    ]
                },
                {
                    variants: [
                        { _id: "b", sku: "2" },
                        { _id: "a", sku: "1!" }
                    ]
                }
            );
            const result = entries(diff);
            expect(result.current["variants.1.sku"]).toBe("changed");
            expect(result.baseline["variants.0.sku"]).toBe("changed");
        });

        it("matches items without an _id by index", () => {
            const diff = diffEntryValues(
                fields,
                { variants: [{ sku: "1" }, { sku: "2" }] },
                { variants: [{ sku: "1" }, { sku: "3" }] }
            );
            expect(entries(diff).current).toEqual({ "variants.1.sku": "changed" });
        });
    });

    describe("dynamic zones", () => {
        it("compares the fields of the same template", () => {
            const diff = diffEntryValues(
                fields,
                { hero: { _templateId: "banner", heading: "Old" } },
                { hero: { _templateId: "banner", heading: "New" } }
            );
            expect(entries(diff).current).toEqual({ "hero.heading": "changed" });
        });

        it("marks the whole value when the template changed", () => {
            const diff = diffEntryValues(
                fields,
                { hero: { _templateId: "banner", heading: "H" } },
                { hero: { _templateId: "video", url: "U" } }
            );
            expect(entries(diff)).toEqual({
                current: { hero: "changed" },
                baseline: { hero: "changed" }
            });
        });

        it("marks a value that was set for the first time", () => {
            const diff = diffEntryValues(
                fields,
                {},
                { hero: { _templateId: "banner", heading: "H" } }
            );
            expect(entries(diff).current).toEqual({ hero: "changed" });
        });

        it("diffs list items by _id and their fields by template", () => {
            const diff = diffEntryValues(
                fields,
                {
                    content: [
                        { _id: "1", _templateId: "text", text: "Hi" },
                        { _id: "2", _templateId: "quote", quote: "Q", by: "Ann" }
                    ]
                },
                {
                    content: [
                        { _id: "2", _templateId: "quote", quote: "Q", by: "Bob" },
                        { _id: "1", _templateId: "text", text: "Hi" },
                        { _id: "3", _templateId: "text", text: "New" }
                    ]
                }
            );
            const result = entries(diff);
            expect(result.current).toEqual({
                "content.0.by": "changed",
                "content.1": "moved",
                "content.2": "added"
            });
            expect(result.baseline).toEqual({
                "content.1.by": "changed",
                "content.0": "moved"
            });
        });

        it("marks a list item whose template changed", () => {
            const diff = diffEntryValues(
                fields,
                { content: [{ _id: "1", _templateId: "text", text: "Hi" }] },
                { content: [{ _id: "1", _templateId: "quote", quote: "Hi" }] }
            );
            expect(entries(diff).current).toEqual({ "content.0": "changed" });
        });
    });
});
