import type { QueryField } from "./QueryField.js";
import type { QueryFieldOption } from "./QueryField.js";
import type { QueryFieldValueType } from "./QueryField.js";

/** A list type's `describeNodeType` answer: the fields a list query can filter on. */
export class ListQueryDescription {
    private static readonly VALUE_TYPES: QueryFieldValueType[] = [
        "text",
        "number",
        "boolean",
        "date",
        "dateOnly",
        "choice"
    ];

    private constructor(
        readonly fields: QueryField[],
        /** 0 when the description has none. */
        readonly maxLimit: number
    ) {}

    /**
     * Parses the answer. A wrong shape fails closed: a field that does not parse is left out, a
     * missing or invalid `maxLimit` is 0. Never sets `emptyOperators`.
     */
    static parse(data: unknown): ListQueryDescription {
        if (!ListQueryDescription.isRecord(data)) {
            return new ListQueryDescription([], 0);
        }
        const fields: QueryField[] = [];
        if (Array.isArray(data.fields)) {
            for (const item of data.fields) {
                const field = ListQueryDescription.parseField(item);
                if (field) {
                    fields.push(field);
                }
            }
        }
        const { maxLimit } = data;
        const validLimit =
            typeof maxLimit === "number" && Number.isInteger(maxLimit) && maxLimit > 0;
        return new ListQueryDescription(fields, validLimit ? maxLimit : 0);
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }

    private static isValueType(value: unknown): value is QueryFieldValueType {
        return ListQueryDescription.VALUE_TYPES.some(type => type === value);
    }

    private static isStrings(value: unknown): value is string[] {
        return Array.isArray(value) && value.every(item => typeof item === "string");
    }

    private static parseOption(value: unknown): QueryFieldOption | null {
        if (!ListQueryDescription.isRecord(value) || typeof value.label !== "string") {
            return null;
        }
        const option = value.value;
        if (
            typeof option !== "string" &&
            typeof option !== "number" &&
            typeof option !== "boolean"
        ) {
            return null;
        }
        return { label: value.label, value: option };
    }

    private static parseOptions(value: unknown): QueryFieldOption[] | null {
        if (!Array.isArray(value)) {
            return null;
        }
        const options: QueryFieldOption[] = [];
        for (const item of value) {
            const option = ListQueryDescription.parseOption(item);
            if (!option) {
                return null;
            }
            options.push(option);
        }
        return options;
    }

    private static parseField(value: unknown): QueryField | null {
        if (!ListQueryDescription.isRecord(value)) {
            return null;
        }
        const { id, label, valueType, operators, sortable } = value;
        if (typeof id !== "string" || id === "" || typeof label !== "string") {
            return null;
        }
        if (
            !ListQueryDescription.isValueType(valueType) ||
            !ListQueryDescription.isStrings(operators) ||
            typeof sortable !== "boolean"
        ) {
            return null;
        }
        const field: QueryField = { id, label, valueType, operators: [...operators], sortable };
        if (value.options !== undefined) {
            const options = ListQueryDescription.parseOptions(value.options);
            if (!options) {
                return null;
            }
            field.options = options;
        }
        return field;
    }
}
