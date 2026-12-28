import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { IFieldVM } from "@webiny/app-admin";
import type { CmsModelField } from "~/types.js";
import { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import { barKind } from "./fieldMarks.js";
import { markedText } from "./fieldMarks.js";
import { startsOpen } from "./fieldMarks.js";
import { textareaRows } from "./fieldMarks.js";

const field = (fieldId: string, type: string, extra: Partial<CmsModelField> = {}) =>
    ({
        id: fieldId,
        fieldId,
        type,
        label: fieldId,
        renderer: { name: "" },
        ...extra
    }) as CmsModelField;

const lexical = (children: unknown[]) => ({ state: { root: { type: "root", children } } });

const fields: CmsModelField[] = [
    field("title", "text"),
    field("size", "text", { predefinedValues: { enabled: true, values: [] } }),
    field("price", "number"),
    field("note", "text"),
    field("body", "rich-text"),
    field("seo", "object", { settings: { fields: [field("metaTitle", "text")] } }),
    field("author", "object", { settings: { fields: [field("name", "text")] } }),
    field("items", "object", { list: true, settings: { fields: [field("sku", "text")] } })
];

const baseline = {
    title: "The old title",
    size: "small",
    price: null,
    note: "A note",
    body: lexical([{ type: "paragraph", children: [{ type: "text", text: "Hello" }] }]),
    seo: { metaTitle: "Old" },
    author: { name: "Ada" },
    items: [{ _id: "a", sku: "1" }]
};
const current = {
    title: "The new title",
    size: "large",
    price: 42,
    note: "",
    // What the editor keeps after all of its text is deleted.
    body: lexical([{ type: "wby-paragraph", children: [] }]),
    seo: { metaTitle: "New" },
    author: { name: "Ada" },
    items: [{ _id: "a", sku: "2" }]
};
const diff = EntryDiff.compare(fields, baseline, current);
const onCurrent = { diff, side: "current" as const };
const onBaseline = { diff, side: "baseline" as const };

describe("barKind", () => {
    it("marks a field that gained a value as added, on both sides", () => {
        expect(barKind(onCurrent, "price", "changed")).toBe("added");
        expect(barKind(onBaseline, "price", "changed")).toBe("added");
    });

    it("marks a field that lost its value as removed, on both sides", () => {
        expect(barKind(onCurrent, "note", "changed")).toBe("removed");
        expect(barKind(onBaseline, "note", "changed")).toBe("removed");
    });

    it("marks a rich text field emptied in the editor as removed", () => {
        expect(barKind(onCurrent, "body", "changed")).toBe("removed");
    });

    it("keeps an edited value as changed", () => {
        expect(barKind(onCurrent, "title", "changed")).toBe("changed");
    });

    it("keeps other kinds as they are", () => {
        expect(barKind(onCurrent, "items.0", "moved")).toBe("moved");
    });
});

describe("markedText", () => {
    it("marks the words each side has on its own", () => {
        const text = (side: typeof onCurrent | typeof onBaseline) => {
            return markedText(side, "title")?.parts.map(part => `${part.kind}:${part.text}`);
        };
        expect(text(onCurrent)).toContain("added:new");
        expect(text(onCurrent)).not.toContain("removed:old");
        expect(text(onBaseline)).toContain("removed:old");
    });

    it("leaves a field with predefined values to its own renderer", () => {
        expect(markedText(onCurrent, "size")).toBeNull();
    });

    it("leaves a field that is not text to its own renderer", () => {
        expect(markedText(onCurrent, "price")).toBeNull();
    });

    it("shows a removed text as empty on the open revision", () => {
        expect(markedText(onCurrent, "note")?.empty).toBe(true);
        expect(markedText(onBaseline, "note")?.empty).toBe(false);
    });
});

describe("textareaRows", () => {
    it("gives the rows the field's textarea has", () => {
        const rendererSettings = { rows: 3 };
        expect(textareaRows({ renderer: "textarea", rendererSettings })).toBe(3);
    });

    it("gives the textarea's default when the field sets no rows", () => {
        expect(textareaRows({ renderer: "textarea" })).toBe(5);
    });

    it("gives nothing for a single line input", () => {
        expect(textareaRows({ renderer: "textInput" })).toBeNull();
    });
});

describe("startsOpen", () => {
    const key = (scopedName: string, part: "object" | "item" = "object") => ({
        field: { scopedName } as IFieldVM,
        part,
        index: part === "item" ? 0 : undefined
    });

    it("opens an object with a change inside", () => {
        expect(startsOpen(onCurrent, key("seo"))).toBe(true);
        expect(startsOpen(onBaseline, key("seo"))).toBe(true);
    });

    it("leaves an unchanged object to its default", () => {
        expect(startsOpen(onCurrent, key("author"))).toBeUndefined();
    });

    it("leaves list items to their default", () => {
        expect(startsOpen(onCurrent, key("items", "item"))).toBeUndefined();
    });

    it("leaves a part without a field to its default", () => {
        expect(startsOpen(onCurrent, { part: "container" })).toBeUndefined();
    });
});
