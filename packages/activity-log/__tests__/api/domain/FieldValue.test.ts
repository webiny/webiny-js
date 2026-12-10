import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { FieldValue } from "~/api/domain/FieldValue.js";
import { FieldPath } from "~/shared/FieldPath.js";

const listItemPath = (item: unknown, index: number): string => {
    const id = FieldValue.from(item).itemId();
    return FieldPath.root().withField("sections").withListItem(id, index).toString();
};

describe("FieldValue", () => {
    describe("a list item's path", () => {
        it("uses the stable id when the item carries one", () => {
            expect(listItemPath({ _id: "aaaaaaaaaaaa", title: "x" }, 4)).toBe(
                "sections#aaaaaaaaaaaa"
            );
        });

        it("falls back to the position when the item has no id", () => {
            // Every entry written before stable ids is in this state until its next save, so this
            // is a permanent branch, not a transitional one.
            expect(listItemPath({ title: "x" }, 4)).toBe("sections[4]");
        });

        it("falls back to the position for an empty id", () => {
            expect(listItemPath({ _id: "" }, 1)).toBe("sections[1]");
        });

        it("falls back to the position for a non-string id", () => {
            expect(listItemPath({ _id: 7 }, 1)).toBe("sections[1]");
        });

        it("falls back to the position for scalars and null", () => {
            expect(listItemPath("plain", 3)).toBe("sections[3]");
            expect(listItemPath(null, 0)).toBe("sections[0]");
        });

        it("distinguishes an identified item from a positional one at the same slot", () => {
            expect(listItemPath({ _id: "aaaaaaaaaaaa" }, 0)).not.toBe(listItemPath({}, 0));
        });
    });

    describe("blocks", () => {
        it("treats a plain object as a block", () => {
            expect(FieldValue.from({ title: "x" }).isBlock()).toBe(true);
        });

        it("does not treat null, lists, dates or scalars as blocks", () => {
            expect(FieldValue.from(null).isBlock()).toBe(false);
            expect(FieldValue.from([]).isBlock()).toBe(false);
            expect(FieldValue.from(new Date()).isBlock()).toBe(false);
            expect(FieldValue.from("text").isBlock()).toBe(false);
        });

        it("reads a block's template id only when it is a string", () => {
            expect(FieldValue.from({ _templateId: "hero" }).templateId()).toBe("hero");
            expect(FieldValue.from({ _templateId: 3 }).templateId()).toBeUndefined();
            expect(FieldValue.from("hero").templateId()).toBeUndefined();
        });

        it("reads anything that is not a list as an empty list", () => {
            expect(FieldValue.from("not a list").asList()).toEqual([]);
            expect(FieldValue.from([1, 2]).asList()).toEqual([1, 2]);
        });
    });
});
