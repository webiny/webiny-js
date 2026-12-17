import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { ContentHash } from "~/api/domain/ContentHash.js";
import { ContentHasher } from "~/api/domain/ContentHasher.js";
import { FieldDescriptor } from "~/api/domain/FieldDescriptor.js";
import { object } from "../features/diffEntry/descriptorHelpers.js";
import { scalar } from "../features/diffEntry/descriptorHelpers.js";
import { template } from "../features/diffEntry/descriptorHelpers.js";
import { zone } from "../features/diffEntry/descriptorHelpers.js";

const sections = FieldDescriptor.from(
    object(
        "sections",
        [
            scalar("title"),
            scalar("data"),
            object("child", [scalar("t"), object("items", [scalar("t")], true)])
        ],
        true
    )
);

const blocks = FieldDescriptor.from(
    zone("blocks", [template("hero", [scalar("headline")]), template("text", [scalar("body")])])
);

const sameItem = (field: FieldDescriptor, one: unknown, other: unknown): boolean => {
    const hasher = new ContentHasher();
    return hasher.ofItem(field, one).equals(hasher.ofItem(field, other));
};

describe("ContentHasher", () => {
    describe("identity is not content", () => {
        it("ignores a block's own _id", () => {
            expect(sameItem(sections, { _id: "aaa", title: "x" }, { _id: "zzz", title: "x" })).toBe(
                true
            );
            expect(sameItem(sections, { _id: "aaa", title: "x" }, { title: "x" })).toBe(true);
        });

        it("ignores the _id of nested blocks at every depth", () => {
            const one = { _id: "a", child: { _id: "b", items: [{ _id: "c1", t: "x" }] } };
            const other = { _id: "z", child: { _id: "y", items: [{ _id: "c2", t: "x" }] } };

            expect(sameItem(sections, one, other)).toBe(true);
        });

        it("keeps an _id held inside a scalar value, which is data", () => {
            const one = { title: "x", data: { _id: "a", name: "x" } };
            const other = { title: "x", data: { _id: "b", name: "x" } };

            expect(sameItem(sections, one, other)).toBe(false);
        });

        it("keeps _templateId, since swapping a template is a real change", () => {
            expect(sameItem(blocks, { _templateId: "hero" }, { _templateId: "text" })).toBe(false);
        });

        it("ignores only the own _id of a block the model cannot describe", () => {
            const one = { _id: "a", _templateId: "retired", legacy: { _id: "x" } };
            const other = { _id: "b", _templateId: "retired", legacy: { _id: "x" } };
            const changed = { _id: "b", _templateId: "retired", legacy: { _id: "y" } };

            expect(sameItem(blocks, one, other)).toBe(true);
            expect(sameItem(blocks, one, changed)).toBe(false);
        });

        it("keeps list order and length when ids are left out", () => {
            const hasher = new ContentHasher();
            const list = (items: unknown[]) => hasher.ofField(sections, items);

            expect(
                list([{ _id: "a" }, { _id: "b", title: "1" }]).equals(list([{}, { title: "1" }]))
            ).toBe(true);
            expect(
                list([{ _id: "a" }, { _id: "b", title: "1" }]).equals(list([{ title: "1" }, {}]))
            ).toBe(false);
        });
    });

    describe("absent values", () => {
        it("treats a missing object, an empty one and one holding nothing as one value", () => {
            const author = FieldDescriptor.from(object("author", [scalar("name")]));
            const hasher = new ContentHasher();
            const absent = hasher.ofField(author, undefined);

            expect(hasher.ofField(author, {}).equals(absent)).toBe(true);
            expect(hasher.ofField(author, { name: "" }).equals(absent)).toBe(true);
            expect(hasher.ofField(author, { name: "x" }).equals(absent)).toBe(false);
        });

        it("treats a missing list and an empty one as one value", () => {
            const tags = FieldDescriptor.from(scalar("tags", true));
            const hasher = new ContentHasher();

            expect(hasher.ofField(tags, []).equals(hasher.ofField(tags, undefined))).toBe(true);
            expect(hasher.ofField(sections, []).equals(hasher.ofField(sections, null))).toBe(true);
        });
    });

    describe("each node is hashed once", () => {
        it("serialises a value once however often it is asked for", () => {
            const spy = vi.spyOn(ContentHash, "of");
            const data = { body: "a long value" };
            const item = { title: "x", data, child: { t: "y" } };
            const hasher = new ContentHasher();

            hasher.ofField(sections, [item]);
            hasher.ofItem(sections, item);
            hasher.ofFields(sections.children!, item);

            const calls = spy.mock.calls.filter(([value]) => value === data);
            spy.mockRestore();

            expect(calls).toHaveLength(1);
        });
    });
});
