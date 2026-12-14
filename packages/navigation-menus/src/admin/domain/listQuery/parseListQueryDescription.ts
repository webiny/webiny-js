import type { QueryField } from "./QueryField.js";
import type { QueryFieldOption } from "./QueryField.js";
import type { QueryFieldValueType } from "./QueryField.js";

export interface ListQueryDescription {
    fields: QueryField[];
    /** 0 when the description has none. */
    maxLimit: number;
}

const VALUE_TYPES: QueryFieldValueType[] = [
    "text",
    "number",
    "boolean",
    "date",
    "dateOnly",
    "choice"
];

const isRecord = (value: unknown): value is Record<string, unknown> => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const isValueType = (value: unknown): value is QueryFieldValueType => {
    return VALUE_TYPES.some(type => type === value);
};

const isStrings = (value: unknown): value is string[] => {
    return Array.isArray(value) && value.every(item => typeof item === "string");
};

const parseOption = (value: unknown): QueryFieldOption | null => {
    if (!isRecord(value) || typeof value.label !== "string") {
        return null;
    }
    const option = value.value;
    if (typeof option !== "string" && typeof option !== "number" && typeof option !== "boolean") {
        return null;
    }
    return { label: value.label, value: option };
};

const parseOptions = (value: unknown): QueryFieldOption[] | null => {
    if (!Array.isArray(value)) {
        return null;
    }
    const options: QueryFieldOption[] = [];
    for (const item of value) {
        const option = parseOption(item);
        if (!option) {
            return null;
        }
        options.push(option);
    }
    return options;
};

const parseField = (value: unknown): QueryField | null => {
    if (!isRecord(value)) {
        return null;
    }
    const { id, label, valueType, operators, sortable } = value;
    if (typeof id !== "string" || id === "" || typeof label !== "string") {
        return null;
    }
    if (!isValueType(valueType) || !isStrings(operators) || typeof sortable !== "boolean") {
        return null;
    }
    const field: QueryField = { id, label, valueType, operators: [...operators], sortable };
    if (value.options !== undefined) {
        const options = parseOptions(value.options);
        if (!options) {
            return null;
        }
        field.options = options;
    }
    return field;
};

/**
 * Parses a list type's `describeNodeType` answer. A wrong shape fails closed: a field that does
 * not parse is left out, a missing or invalid `maxLimit` is 0. Never sets `emptyOperators`.
 */
export const parseListQueryDescription = (data: unknown): ListQueryDescription => {
    if (!isRecord(data)) {
        return { fields: [], maxLimit: 0 };
    }
    const fields: QueryField[] = [];
    if (Array.isArray(data.fields)) {
        for (const item of data.fields) {
            const field = parseField(item);
            if (field) {
                fields.push(field);
            }
        }
    }
    const { maxLimit } = data;
    const validLimit = typeof maxLimit === "number" && Number.isInteger(maxLimit) && maxLimit > 0;
    return { fields, maxLimit: validLimit ? maxLimit : 0 };
};
