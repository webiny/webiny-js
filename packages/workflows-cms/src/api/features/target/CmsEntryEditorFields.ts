import type { CmsEntryValues } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModel } from "@webiny/api-headless-cms/types/index.js";
import type { CmsModelField } from "@webiny/api-headless-cms/types/index.js";
import type { ReviewTargetEditorField } from "@webiny/workflows/api/features/review/ReviewTargetEditor/abstractions.js";

export class CmsEntryEditorFields {
    private static readonly WRITABLE_FIELD_TYPES: string[] = [
        "text",
        "long-text",
        "number",
        "boolean",
        "datetime"
    ];

    static readonly GENERIC_VALIDATION_MESSAGE = "The value could not be validated.";

    private static readonly PREDEFINED_VALUE_MESSAGE =
        "Value sent does not match any of the available predefined values.";

    private static readonly DATETIME_FORMAT_MESSAGE =
        /^Invalid (date|time|dateTime) format for field "[^"]*"\. Expected [^"]*\.$/;

    private constructor(
        private readonly model: Pick<CmsModel, "fields">,
        private readonly values: CmsEntryValues
    ) {}

    static from(model: Pick<CmsModel, "fields">, values: CmsEntryValues): CmsEntryEditorFields {
        return new CmsEntryEditorFields(model, values);
    }

    list(): ReviewTargetEditorField[] {
        return CmsEntryEditorFields.flatten(this.model.fields, this.values, []);
    }

    static isValue(type: string, value: unknown): boolean {
        if (value === null) {
            return true;
        }
        switch (type) {
            case "text":
            case "long-text":
            case "datetime":
                return typeof value === "string";
            case "number":
                return typeof value === "number" && Number.isFinite(value);
            case "boolean":
                return typeof value === "boolean";
            default:
                return false;
        }
    }

    static describe(type: string): string {
        switch (type) {
            case "number":
                return "a number";
            case "boolean":
                return "true or false";
            case "datetime":
                return "a date or time string";
            default:
                return "a string";
        }
    }

    static toValuesPatch(
        current: CmsEntryValues,
        updates: Record<string, unknown>
    ): Record<string, unknown> {
        const patch: Record<string, unknown> = {};
        const copies = new Set<Record<string, unknown>>();
        for (const [path, value] of Object.entries(updates)) {
            const segments = path.split(".");
            const leaf = segments[segments.length - 1];
            let target = patch;
            let source: Record<string, unknown> = current;
            for (const segment of segments.slice(0, -1)) {
                const existing = target[segment];
                const original = source[segment];
                let copy: Record<string, unknown>;
                if (CmsEntryEditorFields.isRecord(existing) && copies.has(existing)) {
                    copy = existing;
                } else {
                    copy = CmsEntryEditorFields.isRecord(original) ? { ...original } : {};
                    copies.add(copy);
                }
                target[segment] = copy;
                target = copy;
                source = CmsEntryEditorFields.isRecord(original) ? original : {};
            }
            target[leaf] = value;
        }
        return patch;
    }

    static safeValidationMessage(
        model: Pick<CmsModel, "fields">,
        path: string[],
        error: unknown
    ): string | null {
        if (typeof error !== "string") {
            return null;
        }
        if (
            error === CmsEntryEditorFields.PREDEFINED_VALUE_MESSAGE ||
            CmsEntryEditorFields.DATETIME_FORMAT_MESSAGE.test(error)
        ) {
            return error;
        }
        const field = CmsEntryEditorFields.findField(model.fields, path);
        if (!field) {
            return null;
        }
        const configured = [...(field.validation ?? []), ...(field.listValidation ?? [])].map(
            item => item.message
        );
        return configured.includes(error) ? error : null;
    }

    private static flatten(
        fields: CmsModelField[],
        values: Record<string, unknown>,
        parentPath: string[]
    ): ReviewTargetEditorField[] {
        const rows: ReviewTargetEditorField[] = [];
        for (const field of fields) {
            const segments = [...parentPath, field.fieldId];
            const value = values[field.fieldId];
            const children = field.settings?.fields;
            if (field.type === "object" && !field.list && Array.isArray(children)) {
                const nested = CmsEntryEditorFields.isRecord(value) ? value : {};
                rows.push(...CmsEntryEditorFields.flatten(children, nested, segments));
                continue;
            }
            rows.push({
                path: segments.join("."),
                label: field.label,
                type: field.type,
                value: CmsEntryEditorFields.normalizeValue(field, value),
                writable:
                    !field.list && CmsEntryEditorFields.WRITABLE_FIELD_TYPES.includes(field.type)
            });
        }
        return rows;
    }

    private static normalizeValue(field: CmsModelField, value: unknown): unknown {
        if (value === undefined) {
            return null;
        }
        if (field.type !== "datetime") {
            return value;
        }
        const subtype = field.settings?.type;
        if (field.list && Array.isArray(value)) {
            return value.map(item => CmsEntryEditorFields.toDatetimeString(item, subtype));
        }
        return CmsEntryEditorFields.toDatetimeString(value, subtype);
    }

    private static toDatetimeString(value: unknown, subtype: unknown): unknown {
        if (!(value instanceof Date)) {
            return value;
        }
        if (Number.isNaN(value.getTime())) {
            return null;
        }
        const iso = value.toISOString();
        return subtype === "date" ? iso.slice(0, 10) : iso;
    }

    private static findField(fields: CmsModelField[], path: string[]): CmsModelField | null {
        let current: CmsModelField[] = fields;
        let found: CmsModelField | null = null;
        for (const segment of path) {
            found = current.find(item => item.fieldId === segment) ?? null;
            if (!found) {
                return null;
            }
            const children = found.settings?.fields;
            current = Array.isArray(children) ? children : [];
        }
        return found;
    }

    private static isRecord(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null && !Array.isArray(value);
    }
}
