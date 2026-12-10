import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";

/**
 * How the field at `path` changed. A field inside a value that changed as a whole, like an added
 * list item or a dynamic zone with another template, is marked too. A field inside a list that
 * only lost or moved an item is not: the layout tree shows those.
 */
export function findFieldChange(
    changes: ReadonlyMap<string, EntryDiffKind>,
    path: string
): EntryDiffKind | undefined {
    const own = changes.get(path);
    if (own) {
        return own;
    }
    const parts = path.split(".");
    for (let length = parts.length - 1; length > 0; length--) {
        const kind = changes.get(parts.slice(0, length).join("."));
        if (kind === "added" || kind === "changed") {
            return kind;
        }
    }
    return undefined;
}
