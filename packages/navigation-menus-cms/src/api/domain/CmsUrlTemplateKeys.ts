import type { NavigationSettingsFieldPlaceholder } from "@webiny/navigation-menus/api/contracts/index.js";
import type { CmsUrlTemplateField } from "./CmsUrlTemplateModel.js";
import type { CmsUrlTemplateModel } from "./CmsUrlTemplateModel.js";

/** The placeholders a CMS URL template can use. */
export class CmsUrlTemplateKeys {
    static readonly ENTRY_VALUES_PREFIX = "entry.values.";

    static readonly MODEL: NavigationSettingsFieldPlaceholder[] = [
        { name: "modelId", label: "Model ID", kind: "text" },
        { name: "language", label: "Language", kind: "text" }
    ];

    private static readonly ENTRY_DATES: NavigationSettingsFieldPlaceholder[] = [
        { name: "entry.createdOn", label: "Created on", kind: "date" },
        { name: "entry.firstPublishedOn", label: "First published on", kind: "date" },
        {
            name: "entry.lastPublishedOn",
            label: "Last published on",
            kind: "date",
            warning: { code: "lastPublishedOn", message: "The URL changes on every republish." }
        }
    ];

    /** The entry placeholders every model has. */
    static genericEntry(): NavigationSettingsFieldPlaceholder[] {
        return [
            ...CmsUrlTemplateKeys.MODEL,
            { name: "entry.id", label: "Revision ID", kind: "text", uniquePerEntry: true },
            { name: "entry.entryId", label: "Entry ID", kind: "text", uniquePerEntry: true },
            ...CmsUrlTemplateKeys.ENTRY_DATES
        ];
    }

    /** The generic entry placeholders plus the model's single-value text and date fields. */
    static entry(model: CmsUrlTemplateModel): NavigationSettingsFieldPlaceholder[] {
        const fieldKeys: NavigationSettingsFieldPlaceholder[] = [];
        for (const field of model.fields) {
            const name = `${CmsUrlTemplateKeys.ENTRY_VALUES_PREFIX}${field.fieldId}`;
            if (CmsUrlTemplateKeys.isTextField(field)) {
                const key: NavigationSettingsFieldPlaceholder = {
                    name,
                    label: field.label,
                    kind: "text"
                };
                if (CmsUrlTemplateKeys.isUniqueField(field)) {
                    key.uniquePerEntry = true;
                }
                if (field.fieldId === model.titleFieldId) {
                    key.warning = {
                        code: "titleField",
                        message: "The URL changes when the entry is renamed."
                    };
                }
                fieldKeys.push(key);
            } else if (CmsUrlTemplateKeys.isDateField(field)) {
                fieldKeys.push({ name, label: field.label, kind: "date" });
            }
        }

        return [...CmsUrlTemplateKeys.genericEntry(), ...fieldKeys];
    }

    /** A single-value text field (choice fields are text too). */
    private static isTextField(field: CmsUrlTemplateField): boolean {
        return field.type === "text" && !field.list;
    }

    private static isDateField(field: CmsUrlTemplateField): boolean {
        if (field.type !== "datetime" || field.list) {
            return false;
        }
        return field.settings?.type !== "time";
    }

    private static isUniqueField(field: CmsUrlTemplateField): boolean {
        return (field.validation ?? []).some(validation => validation.name === "unique");
    }
}
