import type { FieldPath } from "~/shared/FieldPath.js";

/**
 * An entry's values, read by the paths a changeset names.
 *
 * Paths are followed the way the differ wrote them: a field segment by its id, an identified item
 * by its `_id`, a positional item by its index.
 */
export class EntryValues {
    private constructor(private readonly values: Record<string, unknown> | undefined) {}

    static from(values: Record<string, unknown> | undefined): EntryValues {
        return new EntryValues(values);
    }

    /**
     * The value a path points at, or `undefined` when it doesn't resolve, which is the ordinary
     * answer for a path that was added or removed rather than edited.
     */
    at(path: FieldPath): unknown {
        let current: unknown = this.values;

        for (const segment of path.segments) {
            if (current === null || current === undefined) {
                return undefined;
            }

            if (segment.kind === "field") {
                if (typeof current !== "object") {
                    return undefined;
                }
                current = (current as Record<string, unknown>)[segment.fieldId];
                continue;
            }

            if (!Array.isArray(current)) {
                return undefined;
            }

            if (segment.kind === "index") {
                current = current[segment.index];
                continue;
            }

            current = current.find(item => EntryValues.hasItemId(item, segment.id));
        }

        return current;
    }

    private static hasItemId(item: unknown, id: string): boolean {
        if (item === null || typeof item !== "object") {
            return false;
        }

        return (item as { _id?: unknown })._id === id;
    }
}
