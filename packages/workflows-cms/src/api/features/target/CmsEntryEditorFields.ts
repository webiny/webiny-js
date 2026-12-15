import type {
    CmsEntryValues,
    CmsModel,
    CmsModelField
} from "@webiny/api-headless-cms/types/index.js";
import type { ReviewTargetEditorField } from "@webiny/workflows/api/features/review/ReviewTargetEditor/abstractions.js";

export class CmsEntryEditorFields {
    // The field types the AI may write. Everything else is read-only.
    private static readonly WRITABLE_FIELD_TYPES: string[] = [
        "text",
        "long-text",
        "number",
        "boolean",
        "datetime"
    ];

    // What the model reads when a field failed validation with a message it must not see.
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

    // The fields of a CMS revision as the target editor shows them: every field, nested `object`
    // fields flattened to dotted paths, `writable` only for top-level or nested-object fields of a
    // writable type that are not `multipleValues` (`field.list`). A list object is one read-only
    // row and is never descended into, so nothing inside a `multipleValues` object is writable.
    list(): ReviewTargetEditorField[] {
        return CmsEntryEditorFields.flatten(this.model.fields, this.values, []);
    }

    // Whether `value` has the JavaScript type the CMS field type stores. The CMS update path
    // validates validators, required and datetime formats but does not type-check (the GraphQL
    // schema does that for API writes), so the editor does it before writing. `null` clears a field
    // and is always accepted, so the model's own `required` validator decides.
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

    // What the model should send for a writable field type, for the error text.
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

    // The `values` of the entry update for dotted-path writes. The CMS update merges top-level keys
    // only, so a nested write has to carry its whole object: every object on the way is a copy of
    // the current one with the new leaf set (siblings survive), and a `null` or missing object is
    // created. Only the touched top-level keys are in the patch. The paths are already checked
    // against the model (`list`), so they are field ids. The current values are never mutated.
    static toValuesPatch(
        current: CmsEntryValues,
        updates: Record<string, unknown>
    ): Record<string, unknown> {
        const patch: Record<string, unknown> = {};
        // Objects this call created: only those may be written into. A copy of an object carries the
        // current nested objects by reference, so those must be copied before they are changed.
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

    // The CMS validation turns a validator that THREW into its raw `ex.message`, and a validator
    // nobody registered into `There are no "<name>" validators defined.` Neither may reach the
    // model. A message is safe to show when it is one the model author configured on that field
    // (`validation[].message`, `listValidation[].message`) or one of the CMS's own fixed datetime
    // and predefined-value texts. Returns the message when safe, otherwise `null`.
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

    // A datetime value as the CMS write validator accepts it. The CMS reads a datetime as a `Date`;
    // the AI gets a string: `YYYY-MM-DD` for `date`, an ISO string otherwise. Strings pass
    // unchanged and an invalid `Date` is `null`.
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
