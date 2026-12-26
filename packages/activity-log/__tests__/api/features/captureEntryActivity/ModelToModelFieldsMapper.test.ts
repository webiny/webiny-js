import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ModelToModelFieldsMapper } from "~/api/features/captureEntryActivity/ModelToModelFieldsMapper.js";
import { createDiffer } from "../diffEntry/descriptorHelpers.js";
import { summarise } from "../diffEntry/descriptorHelpers.js";
import { field } from "./cmsModelFields.js";
import { template } from "./cmsModelFields.js";

const toDescriptors = ModelToModelFieldsMapper.toDescriptors;

describe("ModelToModelFieldsMapper.toDescriptors", () => {
    it("reads a scalar field", () => {
        expect(toDescriptors([field({ fieldId: "title", label: "Headline" })])).toEqual([
            { fieldId: "title", label: "Headline", kind: "scalar", list: false }
        ]);
    });

    it("carries the list flag", () => {
        const [descriptor] = toDescriptors([field({ fieldId: "tags", list: true })]);

        expect(descriptor!.list).toBe(true);
    });

    it("falls back to the field id when a label is missing", () => {
        const [descriptor] = toDescriptors([field({ fieldId: "title", label: "" })]);

        expect(descriptor!.label).toBe("title");
    });

    it("reads an object field's children", () => {
        const [descriptor] = toDescriptors([
            field({
                fieldId: "author",
                type: "object",
                settings: { fields: [field({ fieldId: "name" })] }
            })
        ]);

        expect(descriptor!.kind).toBe("object");
        expect(descriptor!.fields).toEqual([
            { fieldId: "name", label: "name", kind: "scalar", list: false }
        ]);
    });

    it("reads nested object fields to full depth", () => {
        const [descriptor] = toDescriptors([
            field({
                fieldId: "a",
                type: "object",
                settings: {
                    fields: [
                        field({
                            fieldId: "b",
                            type: "object",
                            settings: { fields: [field({ fieldId: "c" })] }
                        })
                    ]
                }
            })
        ]);

        expect(descriptor!.fields![0]!.fields![0]!.fieldId).toBe("c");
    });

    it("reads dynamic zone templates, labelled by name", () => {
        const hero = template({
            id: "hero",
            name: "Hero",
            fields: [field({ fieldId: "headline" })]
        });
        const [descriptor] = toDescriptors([
            field({
                fieldId: "blocks",
                type: "dynamicZone",
                list: true,
                settings: { templates: [hero] }
            })
        ]);

        expect(descriptor!.kind).toBe("dynamicZone");
        expect(descriptor!.templates).toEqual([
            {
                id: "hero",
                label: "Hero",
                fields: [{ fieldId: "headline", label: "headline", kind: "scalar", list: false }]
            }
        ]);
    });

    it("leaves out layout-only fields, which hold no value", () => {
        const descriptors = toDescriptors([
            field({ fieldId: "title" }),
            field({ fieldId: "sep", type: "uiSeparator" }),
            field({ fieldId: "note", type: "uiAlert" }),
            field({ fieldId: "tabs", type: "uiTabs" })
        ]);

        expect(descriptors.map(descriptor => descriptor.fieldId)).toEqual(["title"]);
    });

    it("survives an object field with no children declared", () => {
        const [descriptor] = toDescriptors([field({ fieldId: "empty", type: "object" })]);

        expect(descriptor!.fields).toEqual([]);
    });

    it("survives a dynamic zone with no templates declared", () => {
        const [descriptor] = toDescriptors([field({ fieldId: "blocks", type: "dynamicZone" })]);

        expect(descriptor!.templates).toBeUndefined();
    });

    it("accepts a model with no fields", () => {
        expect(ModelToModelFieldsMapper.toModelFields({ fields: [] }).fields).toEqual([]);
    });
});

describe("ModelToModelFieldsMapper, through the differ", () => {
    const differ = createDiffer();

    it("diffs a real model shape by fieldId", () => {
        const fields = ModelToModelFieldsMapper.toModelFields({
            fields: [
                field({ fieldId: "title" }),
                field({
                    fieldId: "sections",
                    type: "object",
                    list: true,
                    settings: { fields: [field({ fieldId: "heading" })] }
                })
            ]
        });

        const changeset = differ.diff({
            fields,
            before: { title: "old", sections: [{ _id: "aaa", heading: "keep" }] },
            after: { title: "new", sections: [{ _id: "aaa", heading: "keep" }] }
        });

        expect(summarise(changeset)).toEqual(["title"]);
    });

    it("diffs into a dynamic zone template found in the model", () => {
        const hero = template({
            id: "hero",
            name: "Hero",
            fields: [field({ fieldId: "headline" })]
        });
        const fields = ModelToModelFieldsMapper.toModelFields({
            fields: [
                field({
                    fieldId: "blocks",
                    type: "dynamicZone",
                    list: true,
                    settings: { templates: [hero] }
                })
            ]
        });

        const changeset = differ.diff({
            fields,
            before: { blocks: [{ _id: "aaa", _templateId: "hero", headline: "one" }] },
            after: { blocks: [{ _id: "aaa", _templateId: "hero", headline: "two" }] }
        });

        expect(summarise(changeset)).toEqual(["blocks#aaa.headline"]);
    });
});
