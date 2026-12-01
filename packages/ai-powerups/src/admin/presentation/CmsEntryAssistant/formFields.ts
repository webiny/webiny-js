import type { FormModel } from "@webiny/app-admin";
import type { LayoutNodeVM } from "@webiny/app-admin/features/formModel/abstractions.js";

type FieldVM = FormModel.FieldVM;
type ObjectFieldVM = FormModel.ObjectFieldVM;

/** Kept by the form for its own bookkeeping, never shown and never set by hand. */
const INTERNAL_FIELDS = ["_id", "_templateId"];

export const isObjectField = (field: FieldVM): field is ObjectFieldVM => {
    return field.type === "object";
};

export const isEditable = (field: FieldVM): boolean => {
    return field.visible && field.renderer !== "hidden" && !INTERNAL_FIELDS.includes(field.name);
};

/**
 * The fields a layout shows, in order, from every tab. Separators, alerts and elements hold none.
 */
export const layoutFields = (layout: LayoutNodeVM[]): FieldVM[] => {
    const fields: FieldVM[] = [];
    for (const node of layout) {
        if (node.type === "row") {
            fields.push(...node.fields.filter(isEditable));
        }
        if (node.type === "tabs") {
            for (const tab of node.tabs) {
                fields.push(...layoutFields(tab.layout));
            }
        }
    }
    return fields;
};

/**
 * The field at a path such as `title`, `seo.metaTitle` or `content.2.heading`: names joined with
 * dots, and the index of the item after a list. Throws with the reason when there is none.
 */
export const findField = (form: FormModel.FormVM, path: string): FieldVM => {
    const parts = path.split(".");
    let fields = layoutFields(form.layout);
    let field: FieldVM | undefined;

    for (let i = 0; i < parts.length; i++) {
        const name = parts[i];
        field = fields.find(candidate => candidate.name === name);
        if (!field) {
            throw new Error(`There is no field "${path}" in this entry.`);
        }
        if (i === parts.length - 1) {
            break;
        }
        if (!isObjectField(field)) {
            throw new Error(`"${parts.slice(0, i + 1).join(".")}" holds no fields.`);
        }
        if (!field.isList) {
            fields = field.fields.filter(isEditable);
            continue;
        }

        const index = Number(parts[i + 1]);
        const item = Number.isInteger(index) ? field.items[index] : undefined;
        if (!item) {
            const prefix = parts.slice(0, i + 1).join(".");
            throw new Error(
                `"${prefix}" has no item ${parts[i + 1]}. It has ${field.items.length} items.`
            );
        }
        // The index is part of the path: skip it, and carry on in the item's fields.
        i++;
        if (i === parts.length - 1) {
            throw new Error(`"${path}" is a list item, not a field. Name a field inside it.`);
        }
        fields = item.fields.filter(isEditable);
    }

    if (!field) {
        throw new Error(`There is no field "${path}" in this entry.`);
    }
    return field;
};

/** The list at a path, for the tools that add, move and remove its items. */
export const findList = (form: FormModel.FormVM, path: string): ObjectFieldVM => {
    const field = findField(form, path);
    if (!isObjectField(field) || !field.isList) {
        throw new Error(`"${path}" is not a list. Set its value with setEntryFieldValues.`);
    }
    return field;
};
