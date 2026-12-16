import type { NodeFieldDefinition } from "~/admin/domain/NodeFieldDefinition.js";

/** A custom field value as the node's `extensions` keep it. */
export class ExtensionValue {
    private static readonly DATE_PREFIX = /^\d{4}-\d{2}-\d{2}/;

    /**
     * Writes one custom field value into a copy of the node's `extensions` (`NodeFieldRegistry.ts`
     * schemas): a number as a number, a boolean as a boolean, a date as `YYYY-MM-DD`; an empty value
     * removes the key. Every other key, an unknown extension included, is kept.
     */
    public static write(
        definition: NodeFieldDefinition,
        value: unknown,
        extensions: Record<string, unknown>
    ): Record<string, unknown> {
        const next = { ...extensions };
        const written = ExtensionValue.of(definition, value);
        if (written === null) {
            delete next[definition.fieldId];
        } else {
            next[definition.fieldId] = written;
        }
        return next;
    }

    /** The value as the server schema of the field type accepts it; null removes the key. */
    private static of(definition: NodeFieldDefinition, value: unknown): unknown {
        if (ExtensionValue.isEmpty(value)) {
            return null;
        }
        switch (definition.type) {
            case "number": {
                const number = typeof value === "number" ? value : Number(value);
                return Number.isFinite(number) ? number : null;
            }
            case "boolean":
                return value === true || value === "true";
            case "date": {
                if (value instanceof Date) {
                    return Number.isNaN(value.getTime()) ? null : value.toISOString().slice(0, 10);
                }
                const text = String(value);
                return ExtensionValue.DATE_PREFIX.test(text) ? text.slice(0, 10) : text;
            }
            default:
                return String(value);
        }
    }

    private static isEmpty(value: unknown): boolean {
        return value === null || value === undefined || value === "";
    }
}
