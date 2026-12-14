import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { vi } from "vitest";
import type { IFormModel } from "@webiny/app-admin/features/formModel/index.js";
import type { NodeFieldDefinition } from "~/admin/domain/NodeFieldDefinition.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import { createTestFormModelFactory } from "~/admin/testing/createTestFormModelFactory.js";
import { buildNodeFieldsForm } from "./buildNodeFieldsForm.js";
import type { NodeFieldChangeHandler } from "./buildNodeFieldsForm.js";
import { writeExtensionValue } from "./nodeFieldValues.js";

const definition = (
    fieldId: string,
    type: NodeFieldDefinition["type"],
    extra: Partial<NodeFieldDefinition> = {}
): NodeFieldDefinition => ({
    fieldId,
    type,
    label: `${fieldId} label`,
    translatable: false,
    required: false,
    ...extra
});

const FIELDS: NodeFieldsData = {
    fields: [
        definition("badge", "text", { description: "Shown next to the title." }),
        definition("summary", "longText"),
        definition("priority", "number"),
        definition("featured", "boolean"),
        definition("audience", "select", {
            options: [
                { label: "Everyone", value: "all" },
                { label: "Members", value: "members" }
            ]
        }),
        definition("since", "date"),
        definition("icon", "text", { renderer: "textarea" })
    ],
    layout: [["featured", "priority"], ["badge"], ["summary"], ["audience", "since"], ["icon"]]
};

const createForm = (
    fields: NodeFieldsData = FIELDS,
    values: Record<string, unknown> = {},
    readOnly = false,
    onChange: NodeFieldChangeHandler = vi.fn(),
    lockNonTranslatable = false
): IFormModel =>
    createTestFormModelFactory().create(
        buildNodeFieldsForm(fields, values, readOnly, onChange, lockNonTranslatable)
    );

describe("buildNodeFieldsForm", () => {
    it("builds one field per definition with the mapped renderer", () => {
        const form = createForm();

        expect(form.field("badge").vm.renderer).toBe("textInput");
        expect(form.field("summary").vm.renderer).toBe("textarea");
        expect(form.field("priority").vm.renderer).toBe("numberInput");
        expect(form.field("featured").vm.renderer).toBe("switch");
        expect(form.field("audience").vm.renderer).toBe("select");
        expect(form.field("audience").vm.options).toEqual([
            { label: "Everyone", value: "all" },
            { label: "Members", value: "members" }
        ]);
        expect(form.field("since").vm.renderer).toBe("dateTimeInput");
        expect(form.field("since").type).toBe("datetime");
        // A definition renderer overrides the mapped one.
        expect(form.field("icon").vm.renderer).toBe("textarea");
    });

    it("sets the label and the description as the note", () => {
        const form = createForm();

        expect(form.field("badge").vm.label).toBe("badge label");
        expect(form.field("badge").vm.note).toBe("Shown next to the title.");
        expect(form.field("summary").vm.note).toBeUndefined();
    });

    it("lays the fields out in the server layout order", () => {
        const form = createForm();

        const rows = form.vm.layout.map(row => {
            if (row.type !== "row") {
                return [];
            }
            return row.fields.map(field => field.name);
        });
        expect(rows).toEqual([
            ["featured", "priority"],
            ["badge"],
            ["summary"],
            ["audience", "since"],
            ["icon"]
        ]);
    });

    it("takes the values from the node's extensions", () => {
        const form = createForm(FIELDS, {
            badge: "New",
            priority: 3,
            featured: true,
            since: "2026-12-05"
        });

        expect(form.field("badge").getValue()).toBe("New");
        expect(form.field("priority").getValue()).toBe(3);
        expect(form.field("featured").getValue()).toBe(true);
        expect(form.field("since").getValue()).toBe("2026-12-05");
        expect(form.field("summary").getValue()).toBeNull();
    });

    it("gives a required definition no blocking rule", async () => {
        const fields: NodeFieldsData = {
            fields: [definition("badge", "text", { required: true })],
            layout: [["badge"]]
        };
        const form = createForm(fields);

        expect(await form.validate()).toBe(true);
        expect(form.field("badge").vm.validation.isValid).not.toBe(false);
    });

    it("builds a date definition through datetime() with a YYYY-MM-DD value", () => {
        const onChange = vi.fn();
        const form = createForm(FIELDS, {}, false, onChange);

        form.field("since").vm.onChange("2026-12-05T10:30:00.000Z");

        expect(form.field("since").getValue()).toBe("2026-12-05");
        expect(onChange).toHaveBeenCalledWith("since", "2026-12-05");
    });

    it("disables every field when read-only", () => {
        const form = createForm(FIELDS, {}, true);

        for (const item of FIELDS.fields) {
            expect(form.field(item.fieldId).vm.disabled).toBe(true);
        }
    });

    it("leaves the fields enabled when editable", () => {
        const form = createForm();

        expect(form.field("badge").vm.disabled).toBe(false);
    });

    it("calls onChange once with the field id and value on a change", () => {
        const onChange = vi.fn();
        const form = createForm(FIELDS, {}, false, onChange);

        form.field("badge").vm.onChange("Hot");

        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalledWith("badge", "Hot");
    });
});

describe("writeExtensionValue", () => {
    const extensions: Record<string, unknown> = { badge: "New", legacy: "kept" };

    it("writes a number for a number field", () => {
        expect(writeExtensionValue(definition("priority", "number"), "5", extensions)).toEqual({
            badge: "New",
            legacy: "kept",
            priority: 5
        });
    });

    it("writes a boolean for a boolean field", () => {
        expect(writeExtensionValue(definition("featured", "boolean"), true, {})).toEqual({
            featured: true
        });
        expect(writeExtensionValue(definition("featured", "boolean"), false, {})).toEqual({
            featured: false
        });
    });

    it("writes YYYY-MM-DD for a date field", () => {
        const since = definition("since", "date");

        expect(writeExtensionValue(since, "2026-12-05", {})).toEqual({ since: "2026-12-05" });
        expect(writeExtensionValue(since, "2026-12-05T10:30:00.000Z", {})).toEqual({
            since: "2026-12-05"
        });
    });

    it("removes the key on an empty value", () => {
        const badge = definition("badge", "text");

        expect(writeExtensionValue(badge, "", extensions)).toEqual({ legacy: "kept" });
        expect(writeExtensionValue(badge, null, extensions)).toEqual({ legacy: "kept" });
        expect(writeExtensionValue(definition("priority", "number"), "", { priority: 3 })).toEqual(
            {}
        );
    });

    it("keeps an unknown key and leaves the input as it was", () => {
        const result = writeExtensionValue(definition("badge", "text"), "Hot", extensions);

        expect(result).toEqual({ badge: "Hot", legacy: "kept" });
        expect(extensions).toEqual({ badge: "New", legacy: "kept" });
    });

    describe("lockNonTranslatable", () => {
        const MIXED: NodeFieldsData = {
            fields: [
                definition("badge", "text", { description: "Shown next to the title." }),
                definition("summary", "longText", { translatable: true })
            ],
            layout: []
        };
        const NOTE = "Not translated: the next sync replaces it with the original's value.";

        it("disables a non-translatable field and replaces its note", () => {
            const form = createForm(MIXED, {}, false, vi.fn(), true);

            expect(form.field("badge").vm.disabled).toBe(true);
            expect(form.field("badge").vm.note).toBe(NOTE);
        });

        it("leaves a translatable field alone", () => {
            const form = createForm(MIXED, {}, false, vi.fn(), true);

            expect(form.field("summary").vm.disabled).toBe(false);
            expect(form.field("summary").vm.note).toBeUndefined();
        });

        it("locks nothing without the lock", () => {
            const form = createForm(MIXED);

            expect(form.field("badge").vm.disabled).toBe(false);
            expect(form.field("badge").vm.note).toBe("Shown next to the title.");
        });
    });
});
