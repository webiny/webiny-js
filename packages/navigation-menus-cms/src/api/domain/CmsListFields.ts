import type { CmsListField } from "./EntryListQuery.js";
import type { CmsListFieldOption } from "./EntryListQuery.js";
import type { CmsListModel } from "./EntryListQuery.js";
import type { CmsListModelField } from "./EntryListQuery.js";

const TEXT_OPERATORS = [
    "eq",
    "not",
    "in",
    "not_in",
    "contains",
    "not_contains",
    "startsWith",
    "not_startsWith"
];
const LONG_TEXT_OPERATORS = ["contains", "not_contains"];
const CHOICE_OPERATORS = ["eq", "not", "in", "not_in"];
const NUMBER_OPERATORS = [
    "eq",
    "not",
    "in",
    "not_in",
    "lt",
    "lte",
    "gt",
    "gte",
    "between",
    "not_between"
];
const BOOLEAN_OPERATORS = ["eq", "not"];
const DATE_OPERATORS = ["eq", "not", "lt", "lte", "gt", "gte"];

const SYSTEM_DATE_FIELDS: CmsListField[] = [
    { id: "createdOn", label: "Created on" },
    { id: "firstPublishedOn", label: "First published on" },
    { id: "lastPublishedOn", label: "Last published on" }
].map(item => ({ ...item, valueType: "date", operators: [], sortable: true }));

const FOLDER_FIELD: CmsListField = {
    id: "folderId",
    label: "Folder",
    valueType: "text",
    operators: ["eq"],
    sortable: false
};

/** Keys the CMS storage reinterprets, so a model field of the same id cannot be filtered on. */
const STORAGE_KEYS = ["location", "published", "latest", "wbyDeleted"];

const RESERVED_IDS = new Set([
    FOLDER_FIELD.id,
    ...SYSTEM_DATE_FIELDS.map(field => field.id),
    ...STORAGE_KEYS
]);

/** The fields an entry list can filter and sort on: the model's own, the folder and the system dates. */
export class CmsListFields {
    private constructor(private readonly fields: CmsListField[]) {}

    static from(model: CmsListModel): CmsListFields {
        const fields: CmsListField[] = [];
        for (const field of model.fields) {
            const listField = CmsListFields.toListField(field);
            if (listField) {
                fields.push(listField);
            }
        }
        return new CmsListFields([...fields, FOLDER_FIELD, ...SYSTEM_DATE_FIELDS]);
    }

    private static toListField(field: CmsListModelField): CmsListField | null {
        if (field.list || RESERVED_IDS.has(field.fieldId)) {
            return null;
        }
        const base = { id: field.fieldId, label: field.label };

        switch (field.type) {
            case "text": {
                if (field.predefinedValues?.enabled) {
                    const options: CmsListFieldOption[] = field.predefinedValues.values.map(
                        item => ({
                            label: item.label,
                            value: item.value
                        })
                    );
                    return {
                        ...base,
                        valueType: "choice",
                        operators: CHOICE_OPERATORS,
                        sortable: true,
                        options
                    };
                }
                return { ...base, valueType: "text", operators: TEXT_OPERATORS, sortable: true };
            }
            case "long-text":
                return {
                    ...base,
                    valueType: "text",
                    operators: LONG_TEXT_OPERATORS,
                    sortable: false
                };
            case "number":
                return {
                    ...base,
                    valueType: "number",
                    operators: NUMBER_OPERATORS,
                    sortable: true
                };
            case "boolean":
                return {
                    ...base,
                    valueType: "boolean",
                    operators: BOOLEAN_OPERATORS,
                    sortable: false
                };
            case "datetime": {
                if (field.settings?.type === "time") {
                    return null;
                }
                if (field.settings?.type === "date") {
                    return {
                        ...base,
                        valueType: "dateOnly",
                        operators: DATE_OPERATORS,
                        sortable: true
                    };
                }
                return { ...base, valueType: "date", operators: DATE_OPERATORS, sortable: true };
            }
            default:
                return null;
        }
    }

    toList(): CmsListField[] {
        return this.fields;
    }
}
