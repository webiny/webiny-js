import type { NodeFieldDefinition } from "~/admin/domain/NodeFieldDefinition.js";

export class ExtensionValue {
    private static readonly DATE_PREFIX = /^\d{4}-\d{2}-\d{2}/;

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
