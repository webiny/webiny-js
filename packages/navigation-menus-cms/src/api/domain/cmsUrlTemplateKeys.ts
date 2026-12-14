import type { NavigationSettingsFieldPlaceholder } from "@webiny/navigation-menus/api/contracts/index.js";
import { ENTRY_VALUES_PREFIX } from "./entryValuesPrefix.js";
import type { CmsUrlTemplateField } from "./CmsUrlTemplateModel.js";
import type { CmsUrlTemplateModel } from "./CmsUrlTemplateModel.js";

export const CMS_MODEL_URL_TEMPLATE_KEYS: NavigationSettingsFieldPlaceholder[] = [
    { name: "modelId", label: "Model ID", kind: "text" },
    { name: "language", label: "Language", kind: "text" }
];

const ENTRY_DATE_KEYS: NavigationSettingsFieldPlaceholder[] = [
    { name: "entry.createdOn", label: "Created on", kind: "date" },
    { name: "entry.firstPublishedOn", label: "First published on", kind: "date" },
    {
        name: "entry.lastPublishedOn",
        label: "Last published on",
        kind: "date",
        warning: { code: "lastPublishedOn", message: "The URL changes on every republish." }
    }
];

/** A single-value text field (choice fields are text too). */
const isTextField = (field: CmsUrlTemplateField): boolean => {
    return field.type === "text" && !field.list;
};

const isDateField = (field: CmsUrlTemplateField): boolean => {
    if (field.type !== "datetime" || field.list) {
        return false;
    }
    return field.settings?.type !== "time";
};

const isUniqueField = (field: CmsUrlTemplateField): boolean => {
    return (field.validation ?? []).some(validation => validation.name === "unique");
};

export function cmsGenericEntryUrlTemplateKeys(): NavigationSettingsFieldPlaceholder[] {
    return [
        ...CMS_MODEL_URL_TEMPLATE_KEYS,
        { name: "entry.id", label: "Revision ID", kind: "text", uniquePerEntry: true },
        { name: "entry.entryId", label: "Entry ID", kind: "text", uniquePerEntry: true },
        ...ENTRY_DATE_KEYS
    ];
}

export function cmsEntryUrlTemplateKeys(
    model: CmsUrlTemplateModel
): NavigationSettingsFieldPlaceholder[] {
    const fieldKeys: NavigationSettingsFieldPlaceholder[] = [];
    for (const field of model.fields) {
        const name = `${ENTRY_VALUES_PREFIX}${field.fieldId}`;
        if (isTextField(field)) {
            const key: NavigationSettingsFieldPlaceholder = {
                name,
                label: field.label,
                kind: "text"
            };
            if (isUniqueField(field)) {
                key.uniquePerEntry = true;
            }
            if (field.fieldId === model.titleFieldId) {
                key.warning = {
                    code: "titleField",
                    message: "The URL changes when the entry is renamed."
                };
            }
            fieldKeys.push(key);
        } else if (isDateField(field)) {
            fieldKeys.push({ name, label: field.label, kind: "date" });
        }
    }

    return [...cmsGenericEntryUrlTemplateKeys(), ...fieldKeys];
}
