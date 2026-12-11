import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ContentHash } from "~/api/domain/ContentHash.js";
import { diff } from "./descriptorHelpers.js";
import { object } from "./descriptorHelpers.js";
import { scalar } from "./descriptorHelpers.js";
import { summarise } from "./descriptorHelpers.js";
import { template } from "./descriptorHelpers.js";
import { zone } from "./descriptorHelpers.js";

const item = (id: string, values: Record<string, unknown>) => ({ _id: id, ...values });
const block = (id: string, templateId: string, values: Record<string, unknown> = {}) => ({
    _id: id,
    _templateId: templateId,
    ...values
});

describe("EntryDiffer", () => {
    describe("scalars", () => {
        const fields = [scalar("title"), scalar("body")];

        it("reports a changed field and nothing else", () => {
            const result = diff(fields, { title: "a", body: "keep" }, { title: "b", body: "keep" });

            expect(summarise(result)).toEqual(["title"]);
        });

        it("reports nothing when nothing changed", () => {
            const result = diff(fields, { title: "a" }, { title: "a" });

            expect(result.entries).toEqual([]);
            expect(result.isEmpty()).toBe(true);
        });

        it("does not report a field cleared to empty string against an absent one", () => {
            // The admin form sends "", a GraphQL write sends null, a shallow merge drops the key.
            // None of the three is an edit.
            expect(diff(fields, { title: "" }, {}).entries).toEqual([]);
            expect(diff(fields, { title: null }, { title: "" }).entries).toEqual([]);
        });

        it("reports a field that was actually cleared", () => {
            const result = diff(fields, { title: "a" }, { title: "" });

            expect(summarise(result)).toEqual(["title"]);
        });

        it("treats a list of scalars as one change rather than per index", () => {
            const result = diff([scalar("tags", true)], { tags: ["a", "b"] }, { tags: ["a", "c"] });

            expect(summarise(result)).toEqual(["tags"]);
        });

        it("carries the label captured from the model", () => {
            const labelled = [{ ...scalar("title"), label: "Headline" }];
            const result = diff(labelled, { title: "a" }, { title: "b" });

            expect(result.entries[0]!.label).toBe("Headline");
        });

        it("never puts a value on a changeset entry", () => {
            const result = diff(fields, { title: "secret before" }, { title: "secret after" });

            expect(result.entries).toEqual([{ path: "title", label: "title" }]);
        });
    });

    describe("nested objects", () => {
        const fields = [object("author", [scalar("name"), scalar("email")])];

        it("reports the deep path, not the container", () => {
            const result = diff(
                fields,
                { author: { name: "x", email: "e" } },
                { author: { name: "y", email: "e" } }
            );

            expect(summarise(result)).toEqual(["author.name"]);
        });

        it("does not descend into an unchanged subtree", () => {
            const result = diff(
                fields,
                { author: { name: "x", email: "e" } },
                { author: { name: "x", email: "e" } }
            );

            expect(result.entries).toEqual([]);
        });

        it("reports a whole block appearing without listing its fields", () => {
            const result = diff(fields, {}, { author: { name: "x", email: "e" } });

            expect(summarise(result)).toEqual(["added author"]);
        });

        it("reports a whole block disappearing without listing its fields", () => {
            const result = diff(fields, { author: { name: "x" } }, {});

            expect(summarise(result)).toEqual(["removed author"]);
        });

        it("reports a path three levels deep", () => {
            const deep = [object("a", [object("b", [scalar("c")])])];
            const result = diff(deep, { a: { b: { c: "one" } } }, { a: { b: { c: "two" } } });

            expect(summarise(result)).toEqual(["a.b.c"]);
        });
    });

    describe("repeatable objects, matched on stable id", () => {
        const fields = [object("sections", [scalar("title")], true)];

        it("reports the edited item by id", () => {
            const result = diff(
                fields,
                { sections: [item("aaa", { title: "1" }), item("bbb", { title: "2" })] },
                { sections: [item("aaa", { title: "1" }), item("bbb", { title: "CHANGED" })] }
            );

            expect(summarise(result)).toEqual(["sections#bbb.title"]);
        });

        it("reports one addition when a block is inserted, not a cascade of moves", () => {
            // Inserting at position 1 shifts every later block's index; none of them moved.
            const result = diff(
                fields,
                {
                    sections: [
                        item("aaa", { title: "1" }),
                        item("bbb", { title: "2" }),
                        item("ccc", { title: "3" })
                    ]
                },
                {
                    sections: [
                        item("aaa", { title: "1" }),
                        item("nnn", { title: "new" }),
                        item("bbb", { title: "2" }),
                        item("ccc", { title: "3" })
                    ]
                }
            );

            expect(summarise(result)).toEqual(["added sections#nnn"]);
        });

        it("reports one removal when a block is deleted", () => {
            const result = diff(
                fields,
                { sections: [item("aaa", { title: "1" }), item("bbb", { title: "2" })] },
                { sections: [item("aaa", { title: "1" })] }
            );

            expect(summarise(result)).toEqual(["removed sections#bbb"]);
        });

        it("reports one move when a block is dragged to the front", () => {
            const result = diff(
                fields,
                {
                    sections: [
                        item("aaa", { title: "1" }),
                        item("bbb", { title: "2" }),
                        item("ccc", { title: "3" })
                    ]
                },
                {
                    sections: [
                        item("ccc", { title: "3" }),
                        item("aaa", { title: "1" }),
                        item("bbb", { title: "2" })
                    ]
                }
            );

            expect(summarise(result)).toEqual(["moved sections#ccc"]);
        });

        it("reports both the move and the edit when a block is dragged and changed", () => {
            const result = diff(
                fields,
                { sections: [item("aaa", { title: "1" }), item("bbb", { title: "2" })] },
                { sections: [item("bbb", { title: "EDITED" }), item("aaa", { title: "1" })] }
            );

            expect(summarise(result)).toEqual(["moved sections#bbb", "sections#bbb.title"]);
        });

        it("does not descend into an added block", () => {
            const result = diff(
                fields,
                { sections: [] },
                { sections: [item("nnn", { title: "brand new" })] }
            );

            expect(summarise(result)).toEqual(["added sections#nnn"]);
        });

        it("reports nothing when a repeatable field is untouched", () => {
            const sections = [item("aaa", { title: "1" }), item("bbb", { title: "2" })];
            const result = diff(fields, { sections }, { sections: [...sections] });

            expect(result.entries).toEqual([]);
        });
    });

    describe("id churn", () => {
        const fields = [object("sections", [scalar("title")], true)];

        it("treats a rewritten id with identical content as the same block", () => {
            // This stops an import or migration reporting a whole page as deleted and re-added.
            const result = diff(
                fields,
                { sections: [item("aaa", { title: "1" }), item("bbb", { title: "2" })] },
                { sections: [item("xxx", { title: "1" }), item("yyy", { title: "2" })] }
            );

            expect(result.entries).toEqual([]);
        });

        it("reports a churned block that also changed as a removal plus an addition", () => {
            /*
             * A boundary of the churn rule, not an oversight: both sides carry ids, they disagree,
             * and no content matches. Reporting an edit would assume position implies identity,
             * which is what stable ids exist to avoid.
             */
            const result = diff(
                fields,
                { sections: [item("aaa", { title: "1" }), item("bbb", { title: "2" })] },
                { sections: [item("xxx", { title: "1" }), item("yyy", { title: "CHANGED" })] }
            );

            expect(summarise(result).sort()).toEqual([
                "added sections#yyy",
                "removed sections#bbb"
            ]);
        });

        it("does not treat two differently-identified, differently-contented blocks as one", () => {
            const result = diff(
                fields,
                { sections: [item("aaa", { title: "1" })] },
                { sections: [item("xxx", { title: "totally different" })] }
            );

            expect(summarise(result).sort()).toEqual([
                "added sections#xxx",
                "removed sections#aaa"
            ]);
        });
    });

    describe("identity being established", () => {
        const fields = [object("sections", [scalar("title")], true)];

        it("reports nothing when id-less items gain ids without changing", () => {
            // Otherwise the first save of every entry written before stable ids would claim the
            // whole entry was rewritten.
            const result = diff(
                fields,
                { sections: [{ title: "1" }, { title: "2" }] },
                { sections: [item("aaa", { title: "1" }), item("bbb", { title: "2" })] }
            );

            expect(result.entries).toEqual([]);
        });

        it("reports only the edit when ids arrive in the same save as a change", () => {
            const result = diff(
                fields,
                { sections: [{ title: "1" }, { title: "2" }] },
                { sections: [item("aaa", { title: "1" }), item("bbb", { title: "CHANGED" })] }
            );

            expect(summarise(result)).toEqual(["sections#bbb.title"]);
        });
    });

    describe("id-less lists", () => {
        const fields = [object("sections", [scalar("title")], true)];

        it("reports an edit as an edit, not a removal plus an addition", () => {
            const result = diff(
                fields,
                { sections: [{ title: "1" }, { title: "2" }] },
                { sections: [{ title: "1" }, { title: "CHANGED" }] }
            );

            expect(summarise(result)).toEqual(["sections[1].title"]);
        });

        it("reports an appended item as an addition", () => {
            const result = diff(
                fields,
                { sections: [{ title: "1" }] },
                { sections: [{ title: "1" }, { title: "2" }] }
            );

            expect(summarise(result)).toEqual(["added sections[1]"]);
        });

        it("reports a deleted item as a removal", () => {
            const result = diff(
                fields,
                { sections: [{ title: "1" }, { title: "2" }] },
                { sections: [{ title: "1" }] }
            );

            expect(summarise(result)).toEqual(["removed sections[1]"]);
        });

        it("uses positional paths, since there is no identity to key on", () => {
            const result = diff(
                fields,
                { sections: [{ title: "1" }] },
                { sections: [{ title: "2" }] }
            );

            expect(summarise(result)).toEqual(["sections[0].title"]);
        });

        it("attributes an insertion and an unrelated edit to the right items", () => {
            // A flat positional zip pairs the inserted block with the edited block's original.
            const result = diff(
                fields,
                { sections: [{ title: "A" }, { title: "B" }, { title: "C" }] },
                {
                    sections: [
                        { title: "NEW" },
                        { title: "A" },
                        { title: "B-edited" },
                        { title: "C" }
                    ]
                }
            );

            expect(summarise(result)).toEqual(["added sections[0]", "sections[2].title"]);
        });

        it("attributes a deletion and an unrelated edit to the right items", () => {
            const result = diff(
                fields,
                { sections: [{ title: "A" }, { title: "B" }, { title: "C" }, { title: "D" }] },
                { sections: [{ title: "A" }, { title: "B-edited" }, { title: "D" }] }
            );

            expect(summarise(result)).toEqual(["removed sections[2]", "sections[1].title"]);
        });

        it("keeps edits on both sides of an untouched block in their own places", () => {
            const result = diff(
                fields,
                { sections: [{ title: "A" }, { title: "KEEP" }, { title: "B" }] },
                { sections: [{ title: "A2" }, { title: "KEEP" }, { title: "B2" }] }
            );

            expect(summarise(result)).toEqual(["sections[0].title", "sections[2].title"]);
        });
    });

    describe("dynamic zones", () => {
        const fields = [
            zone("blocks", [
                template("hero", [scalar("headline")]),
                template("text", [scalar("body")])
            ])
        ];

        it("reports an edit inside the matching template", () => {
            const result = diff(
                fields,
                { blocks: [block("aaa", "hero", { headline: "one" })] },
                { blocks: [block("aaa", "hero", { headline: "two" })] }
            );

            expect(summarise(result)).toEqual(["blocks#aaa.headline"]);
        });

        it("reports a template swap as a replacement without descending", () => {
            const result = diff(
                fields,
                { blocks: [block("aaa", "hero", { headline: "one" })] },
                { blocks: [block("aaa", "text", { body: "prose" })] }
            );

            expect(summarise(result)).toEqual(["replaced blocks#aaa"]);
        });

        it("reports a block whose template the model no longer defines", () => {
            const result = diff(
                fields,
                { blocks: [block("aaa", "retired", { legacy: "one" })] },
                { blocks: [block("aaa", "retired", { legacy: "two" })] }
            );

            expect(summarise(result)).toEqual(["blocks#aaa"]);
        });

        it("reports an added block once", () => {
            const result = diff(
                fields,
                { blocks: [block("aaa", "hero", { headline: "one" })] },
                {
                    blocks: [
                        block("aaa", "hero", { headline: "one" }),
                        block("bbb", "text", { body: "prose" })
                    ]
                }
            );

            expect(summarise(result)).toEqual(["added blocks#bbb"]);
        });
    });

    describe("the cap", () => {
        it("does not roll up a changeset within the cap", () => {
            const fields = [scalar("a"), scalar("b")];
            const result = diff(fields, { a: "1", b: "1" }, { a: "2", b: "2" }, 5);

            expect(result.truncated).toBe(false);
            expect(result.entries).toHaveLength(2);
        });

        it("rolls the overflow up to its nearest common parent", () => {
            const fields = [object("author", [scalar("a"), scalar("b"), scalar("c")])];
            const result = diff(
                fields,
                { author: { a: "1", b: "1", c: "1" } },
                { author: { a: "2", b: "2", c: "2" } },
                1
            );

            expect(result.truncated).toBe(true);
            expect(summarise(result)).toEqual(["author.a", "author"]);
        });

        it("rolls up to the target root when the overflow shares no ancestor", () => {
            const fields = [scalar("a"), scalar("b"), scalar("c")];
            const result = diff(fields, { a: "1", b: "1", c: "1" }, { a: "2", b: "2", c: "2" }, 1);

            expect(result.truncated).toBe(true);
            expect(result.entries).toHaveLength(2);
            expect(result.entries[1]).toEqual({ path: "", label: "" });
        });

        it("labels the rolled-up entry from the model", () => {
            const fields = [
                { ...object("author", [scalar("a"), scalar("b"), scalar("c")]), label: "Author" }
            ];
            const result = diff(
                fields,
                { author: { a: "1", b: "1", c: "1" } },
                { author: { a: "2", b: "2", c: "2" } },
                1
            );

            expect(result.entries[1]).toEqual({ path: "author", label: "Author" });
        });

        it("labels a rolled-up entry inside a list item by the list's field", () => {
            const fields = [
                {
                    ...object("sections", [scalar("a"), scalar("b"), scalar("c")], true),
                    label: "Sections"
                }
            ];
            const result = diff(
                fields,
                { sections: [item("aaa", { a: "1", b: "1", c: "1" })] },
                { sections: [item("aaa", { a: "2", b: "2", c: "2" })] },
                1
            );

            expect(result.entries[1]).toEqual({ path: "sections#aaa", label: "Sections" });
        });

        it("leaves a single overflow entry at its own path", () => {
            // The common parent of one path is that path, so nothing is lost; the record is only
            // marked truncated.
            const fields = [object("author", [scalar("a"), scalar("b")])];
            const result = diff(
                fields,
                { author: { a: "1", b: "1" } },
                { author: { a: "2", b: "2" } },
                1
            );

            expect(result.truncated).toBe(true);
            expect(summarise(result)).toEqual(["author.a", "author.b"]);
        });

        it("caps at 100 entries by default", () => {
            const fields: ReturnType<typeof scalar>[] = [];
            const before: Record<string, string> = {};
            const after: Record<string, string> = {};
            for (let index = 0; index < 101; index++) {
                fields.push(scalar(`f${index}`));
                before[`f${index}`] = "1";
                after[`f${index}`] = "2";
            }

            const result = diff(fields, before, after);

            expect(result.truncated).toBe(true);
            expect(result.entries).toHaveLength(101);
            expect(result.entries[100]).toEqual({ path: "f100", label: "f100" });
        });
    });

    describe("ids inside scalar values", () => {
        it("reports a changed _id in a json field", () => {
            const fields = [scalar("data")];
            const result = diff(
                fields,
                { data: { _id: "a", name: "x" } },
                { data: { _id: "b", name: "x" } }
            );

            expect(summarise(result)).toEqual(["data"]);
        });

        it("reports a changed _id in a json field nested in a block", () => {
            const fields = [object("sections", [scalar("data")], true)];
            const result = diff(
                fields,
                { sections: [item("aaa", { data: { _id: "a", name: "x" } })] },
                { sections: [item("aaa", { data: { _id: "b", name: "x" } })] }
            );

            expect(summarise(result)).toEqual(["sections#aaa.data"]);
        });
    });

    describe("empty values", () => {
        it("does not report a list field going from missing to empty", () => {
            expect(diff([scalar("tags", true)], {}, { tags: [] }).entries).toEqual([]);
        });

        it("does not report an object field going from missing to holding nothing", () => {
            const fields = [object("author", [scalar("name")])];

            expect(diff(fields, {}, { author: {} }).entries).toEqual([]);
            expect(diff(fields, {}, { author: { name: "" } }).entries).toEqual([]);
        });

        it("still reports an object field that gained content", () => {
            const fields = [object("author", [scalar("name")])];

            expect(summarise(diff(fields, {}, { author: { name: "x" } }))).toEqual([
                "added author"
            ]);
        });
    });

    describe("cost", () => {
        it("hashes a deep value once per side, however deep the change sits", () => {
            const fields = [
                zone("blocks", [
                    template("hero", [
                        scalar("body"),
                        object("cards", [scalar("text"), scalar("rich")], true)
                    ])
                ])
            ];
            const beforeRich = { root: { children: ["a long rich text value"] } };
            const afterRich = { root: { children: ["a long rich text value, edited"] } };
            const entry = (rich: unknown) => ({
                blocks: [
                    block("aaa", "hero", { body: "b", cards: [item("c1", { text: "t", rich })] })
                ]
            });

            const spy = vi.spyOn(ContentHash, "of");
            const result = diff(fields, entry(beforeRich), entry(afterRich));
            const calls = spy.mock.calls.filter(([value]) => {
                return value === beforeRich || value === afterRich;
            });
            spy.mockRestore();

            expect(summarise(result)).toEqual(["blocks#aaa.cards#c1.rich"]);
            expect(calls).toHaveLength(2);
        });
    });

    describe("robustness", () => {
        it("survives an item id holding a path separator", () => {
            const fields = [object("sections", [scalar("title")], true)];
            const result = diff(
                fields,
                { sections: [item("a.b", { title: "1" })] },
                { sections: [item("a.b", { title: "2" })] }
            );

            expect(summarise(result)).toEqual(["sections[0].title"]);
        });

        it("survives a null item in a repeatable field", () => {
            const fields = [object("sections", [scalar("title")], true)];

            expect(() =>
                diff(fields, { sections: [null] }, { sections: [{ title: "x" }] })
            ).not.toThrow();
        });

        it("survives a field holding the wrong shape entirely", () => {
            const fields = [object("sections", [scalar("title")], true)];
            const result = diff(fields, { sections: "not a list" }, { sections: [] });

            expect(result.truncated).toBe(false);
        });

        it("reports nothing for two empty entries", () => {
            expect(diff([scalar("title")], {}, {}).entries).toEqual([]);
        });

        it("accepts null value trees", () => {
            expect(diff([scalar("title")], null, null).entries).toEqual([]);
        });
    });
});
