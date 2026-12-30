import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { CmsModelField } from "~/types.js";
import { EntryDiff } from "./EntryDiff.js";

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

const entries = (diff: EntryDiff) => ({
    current: Object.fromEntries(diff.current),
    baseline: Object.fromEntries(diff.baseline)
});

describe("EntryDiff.compare", () => {
    it("finds no changes in equal values", () => {
        const values = {
            title: "A",
            tags: ["x"],
            seo: { _id: "s", metaTitle: "M" },
            variants: [{ _id: "v1", sku: "1" }]
        };
        const diff = EntryDiff.compare(fields, values, structuredClone(values));
        expect(diff.hasChanges).toBe(false);
        expect(entries(diff)).toEqual({ current: {}, baseline: {} });
    });

    it("marks changed top level fields on both sides", () => {
        const diff = EntryDiff.compare(fields, { title: "A", price: 1 }, { title: "B", price: 1 });
        expect(diff.hasChanges).toBe(true);
        expect(entries(diff)).toEqual({
            current: { title: "changed" },
            baseline: { title: "changed" }
        });
    });

    it("treats null, undefined, empty string and empty list as the same", () => {
        const diff = EntryDiff.compare(
            fields,
            { title: null, tags: [], body: undefined },
            { title: "", tags: null }
        );
        expect(diff.hasChanges).toBe(false);
    });

    it("compares a list of primitives as a whole", () => {
        const diff = EntryDiff.compare(fields, { tags: ["a", "b"] }, { tags: ["b", "a"] });
        expect(entries(diff).current).toEqual({ tags: "changed" });
    });

    it("compares rich text as a whole", () => {
        const before = { body: { root: { children: [{ text: "Hello" }] } } };
        const after = { body: { root: { children: [{ text: "Hello!" }] } } };
        expect(entries(EntryDiff.compare(fields, before, after)).current).toEqual({
            body: "changed"
        });
        expect(EntryDiff.compare(fields, before, structuredClone(before)).hasChanges).toBe(false);
    });

    it("ignores the revision of a referenced entry", () => {
        const diff = EntryDiff.compare(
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
        const diff = EntryDiff.compare(
            fields,
            { author: { modelId: "author", id: "a1#0001" } },
            { author: { modelId: "author", id: "a2#0001" } }
        );
        expect(entries(diff).current).toEqual({ author: "changed" });
    });

    it("marks the changed field inside a single object", () => {
        const diff = EntryDiff.compare(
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
        const diff = EntryDiff.compare(fields, { removedField: 1 }, { removedField: 2 });
        expect(diff.hasChanges).toBe(false);
    });

    describe("object lists", () => {
        it("marks a changed field inside a matched item", () => {
            const diff = EntryDiff.compare(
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
            const diff = EntryDiff.compare(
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
            const diff = EntryDiff.compare(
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
            // The fields of the removed item went with it. The fields of the others did not.
            expect(diff.changeAt("baseline", "variants.0.sku")).toBe("removed");
            expect(diff.changeAt("baseline", "variants.1.sku")).toBeUndefined();
            expect(diff.changeAt("current", "variants.0.sku")).toBeUndefined();
        });

        it("marks only the item that moved, at its index on each side", () => {
            const item = (id: string) => ({ _id: id, sku: id });
            const diff = EntryDiff.compare(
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
            const diff = EntryDiff.compare(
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
            const diff = EntryDiff.compare(
                fields,
                { variants: [{ sku: "1" }, { sku: "2" }] },
                { variants: [{ sku: "1" }, { sku: "3" }] }
            );
            expect(entries(diff).current).toEqual({ "variants.1.sku": "changed" });
        });
    });

    describe("dynamic zones", () => {
        it("compares the fields of the same template", () => {
            const diff = EntryDiff.compare(
                fields,
                { hero: { _templateId: "banner", heading: "Old" } },
                { hero: { _templateId: "banner", heading: "New" } }
            );
            expect(entries(diff).current).toEqual({ "hero.heading": "changed" });
        });

        it("marks the whole value when the template changed", () => {
            const diff = EntryDiff.compare(
                fields,
                { hero: { _templateId: "banner", heading: "H" } },
                { hero: { _templateId: "video", url: "U" } }
            );
            expect(entries(diff)).toEqual({
                current: { hero: "changed" },
                baseline: { hero: "changed" }
            });
        });

        it("lists another template as a change of the zone, where the zone is", () => {
            const diff = EntryDiff.compare(
                fields,
                { hero: { _templateId: "banner", heading: "H" } },
                { hero: { _templateId: "video", url: "U" } }
            );
            const [change] = diff.changes;
            expect(change.label).toBe("hero");
            expect(change.trail).toEqual([]);
            expect(change.group).toBeNull();
        });

        it("marks a value that was set for the first time", () => {
            const diff = EntryDiff.compare(
                fields,
                {},
                { hero: { _templateId: "banner", heading: "H" } }
            );
            expect(entries(diff).current).toEqual({ hero: "changed" });
        });

        it("diffs list items by _id and their fields by template", () => {
            const diff = EntryDiff.compare(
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
            const diff = EntryDiff.compare(
                fields,
                { content: [{ _id: "1", _templateId: "text", text: "Hi" }] },
                { content: [{ _id: "1", _templateId: "quote", quote: "Hi" }] }
            );
            expect(entries(diff).current).toEqual({ "content.0": "changed" });
        });
    });
});

describe("EntryDiff.changeAt", () => {
    const diff = EntryDiff.compare(
        fields,
        {
            title: "Old",
            variants: [
                { _id: "a", sku: "1" },
                { _id: "b", sku: "2" }
            ],
            hero: { _templateId: "banner", heading: "H" },
            content: [
                { _id: "1", _templateId: "text", text: "One" },
                { _id: "2", _templateId: "text", text: "Two" }
            ]
        },
        {
            title: "New",
            variants: [
                { _id: "a", sku: "1" },
                { _id: "c", sku: "3" }
            ],
            hero: { _templateId: "video", url: "U" },
            content: [
                { _id: "2", _templateId: "text", text: "Two" },
                { _id: "1", _templateId: "text", text: "One" }
            ]
        }
    );

    it("returns the field's own change", () => {
        expect(diff.changeAt("current", "title")).toBe("changed");
        expect(diff.changeAt("baseline", "title")).toBe("changed");
    });

    it("marks the fields of an added item and of a value that changed as a whole", () => {
        expect(diff.changeAt("current", "variants.1.sku")).toBe("added");
        expect(diff.changeAt("current", "hero.url")).toBe("changed");
    });

    it("leaves the fields of a list that lost an item, and of a moved item, unmarked", () => {
        expect(diff.changeAt("current", "variants")).toBe("removed");
        expect(diff.changeAt("current", "variants.0.sku")).toBeUndefined();
        expect(diff.changeAt("current", "content.1")).toBe("moved");
        expect(diff.changeAt("current", "content.1.text")).toBeUndefined();
    });

    it("does not match a path that only starts with the same letters", () => {
        expect(diff.changeAt("current", "titleSuffix")).toBeUndefined();
        expect(diff.changeAt("current", "variants.10.sku")).toBeUndefined();
    });
});

describe("EntryDiff.changes", () => {
    const zone = field("blocks", "dynamicZone", {
        label: "Content",
        list: true,
        settings: {
            templates: [
                {
                    id: "hero",
                    name: "Hero",
                    fields: [field("title", "text", { label: "Title" })]
                },
                {
                    id: "banner",
                    name: "Banner",
                    fields: [field("title", "text", { label: "Title" })]
                }
            ] as any
        }
    });
    const model = [field("title", "text", { label: "Title" }), zone];

    const baseline = {
        title: "Old",
        blocks: [
            { _id: "1", _templateId: "hero", title: "Hi" },
            { _id: "2", _templateId: "banner", title: "Gone" },
            { _id: "3", _templateId: "banner", title: "Stays" }
        ]
    };
    const current = {
        title: "New",
        blocks: [
            { _id: "1", _templateId: "hero", title: "Hello" },
            { _id: "3", _templateId: "banner", title: "Stays" },
            { _id: "4", _templateId: "banner", title: "Fresh" }
        ]
    };
    const diff = EntryDiff.compare(model, baseline, current);
    const summary = diff.changes.map(change => ({
        kind: change.kind,
        group: change.group?.label ?? null,
        trail: change.trail,
        label: change.label,
        baselinePath: change.baselinePath,
        currentPath: change.currentPath
    }));

    it("lists each change once, in the order of the current values", () => {
        expect(summary).toEqual([
            {
                kind: "changed",
                group: null,
                trail: [],
                label: "Title",
                baselinePath: "title",
                currentPath: "title"
            },
            {
                kind: "changed",
                group: "Content",
                trail: ["Hero"],
                label: "Title",
                baselinePath: "blocks.0.title",
                currentPath: "blocks.0.title"
            },
            {
                kind: "added",
                group: "Content",
                trail: [],
                label: "Banner",
                baselinePath: null,
                currentPath: "blocks.2"
            },
            {
                kind: "removed",
                group: "Content",
                trail: [],
                label: "Banner",
                baselinePath: "blocks.1",
                currentPath: null
            }
        ]);
    });

    it("keeps the values on each side", () => {
        expect(diff.changes[0].baselineValue).toBe("Old");
        expect(diff.changes[0].currentValue).toBe("New");
        expect(diff.changes[2].currentValue).toEqual(current.blocks[2]);
        expect(diff.changes[3].baselineValue).toEqual(baseline.blocks[1]);
        expect(diff.changes[3].item).toEqual({
            listPath: { baseline: "blocks", current: "blocks" },
            baselineIndex: 1,
            currentIndex: null
        });
    });

    it("counts the changes by kind", () => {
        expect(diff.counts).toEqual({ changed: 2, added: 1, removed: 1, moved: 0 });
    });

    it("finds the edits inside an item and the items removed from a list", () => {
        expect(
            diff.allChangesInside("current", "blocks.0").map(change => change.currentPath)
        ).toEqual(["blocks.0.title"]);
        expect(diff.allChangesInside("current", "blocks.2")).toEqual([]);
        expect(diff.removedFrom("blocks").map(change => change.baselinePath)).toEqual(["blocks.1"]);
    });

    it("finds the edits inside a baseline item and the items added to a baseline list", () => {
        expect(
            diff.allChangesInside("baseline", "blocks.0").map(change => change.baselinePath)
        ).toEqual(["blocks.0.title"]);
        expect(diff.allChangesInside("baseline", "blocks.1")).toEqual([]);
        expect(diff.addedTo("blocks").map(change => change.currentPath)).toEqual(["blocks.2"]);
    });

    it("tells whether a field, a field inside it or a value around it changed", () => {
        expect(diff.touches("current", "title")).toBe(true);
        expect(diff.touches("current", "blocks")).toBe(true);
        expect(diff.touches("current", "blocks.0")).toBe(true);
        expect(diff.touches("current", "blocks.2.title")).toBe(true);
        expect(diff.touches("current", "blocks.1")).toBe(false);
        expect(diff.touches("current", "blocks.1.title")).toBe(false);
        expect(diff.touches("baseline", "blocks.1")).toBe(true);
        expect(diff.touches("baseline", "blocks.1.title")).toBe(true);
        expect(diff.touches("baseline", "blocks.2")).toBe(false);
    });

    it("lists a moved item", () => {
        const moved = EntryDiff.compare(
            model,
            { blocks: [baseline.blocks[0], baseline.blocks[2]] },
            { blocks: [baseline.blocks[2], baseline.blocks[0]] }
        );
        expect(moved.changes.map(change => [change.kind, change.currentPath])).toEqual([
            ["moved", "blocks.1"]
        ]);
    });

    it("finds a moved item in its list on each side", () => {
        const moved = EntryDiff.compare(
            model,
            { blocks: [baseline.blocks[0], baseline.blocks[2]] },
            { blocks: [baseline.blocks[2], baseline.blocks[0]] }
        );
        expect(moved.movedIn("current", "blocks").map(change => change.currentPath)).toEqual([
            "blocks.1"
        ]);
        expect(moved.movedIn("baseline", "blocks").map(change => change.baselinePath)).toEqual([
            "blocks.0"
        ]);
        expect(moved.movedIn("current", "title")).toEqual([]);
    });
});

describe("EntryDiff.allChangesInside", () => {
    const faqFields: CmsModelField[] = [
        field("faqs", "object", {
            list: true,
            settings: {
                fields: [
                    field("title", "text"),
                    field("items", "object", {
                        list: true,
                        settings: { fields: [field("q", "text")] }
                    })
                ]
            }
        })
    ];
    const baseline = {
        faqs: [
            {
                _id: "faq",
                title: "FAQ",
                items: [
                    { _id: "a", q: "Shipping?" },
                    { _id: "b", q: "Returns?" },
                    { _id: "c", q: "Abroad?" }
                ]
            }
        ]
    };
    const current = {
        faqs: [
            {
                _id: "faq",
                title: "FAQ",
                items: [
                    { _id: "c", q: "Abroad?" },
                    { _id: "b", q: "Can I return items?" },
                    { _id: "d", q: "Warranty?" }
                ]
            }
        ]
    };
    const diff = EntryDiff.compare(faqFields, baseline, current);

    it("counts the items added, removed and moved in a nested list, and the edits", () => {
        const kinds = (side: "current" | "baseline") =>
            diff
                .allChangesInside(side, "faqs.0")
                .map(change => change.kind)
                .sort();
        expect(kinds("current")).toEqual(["added", "changed", "moved", "removed"]);
        expect(kinds("baseline")).toEqual(["added", "changed", "moved", "removed"]);
    });

    it("does not count the change of the item itself", () => {
        expect(diff.allChangesInside("current", "faqs.0.items.1")).toHaveLength(1);
        expect(diff.allChangesInside("current", "faqs.0.items.0")).toEqual([]);
    });
});

describe("EntryDiff, a list item as a whole", () => {
    it("is changed only when a dynamic zone item gets another template", () => {
        const diff = EntryDiff.compare(
            fields,
            {
                content: [{ _id: "a", _templateId: "text", body: "B" }],
                variants: [{ _id: "v", sku: "1", stock: 1 }]
            },
            {
                content: [{ _id: "a", _templateId: "quote", quote: "Q" }],
                variants: [{ _id: "v", sku: "2", stock: 2 }]
            }
        );
        expect(diff.current.get("content.0")).toBe("changed");
        expect(diff.allChangesInside("current", "content.0")).toEqual([]);
        expect(diff.current.get("variants.0")).toBeUndefined();
        expect(diff.allChangesInside("current", "variants.0")).toHaveLength(2);
    });
});
