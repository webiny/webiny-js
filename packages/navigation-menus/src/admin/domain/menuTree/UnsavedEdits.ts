import type { EditorNode } from "./EditorNode.js";
import { MovedNodeIds } from "~/shared/MovedNodeIds.js";

export interface UnsavedEdit {
    /** Null for an edit of the menu itself (its title or settings). */
    nodeId: string | null;
    title: string;
    description: string;
}

export interface UnsavedEditsInput {
    /** Both trees are without tombstones. */
    loaded: EditorNode[];
    working: EditorNode[];
    typeLabel: (type: string) => string;
    fieldLabel: (fieldId: string) => string;
}

interface IndexedNode {
    node: EditorNode;
    parent: EditorNode | null;
    siblings: EditorNode[];
    index: number;
}

/** The unsaved edits of the editor's tree, one item per changed, added or removed node. */
export class UnsavedEdits {
    private static readonly EXTERNAL_TYPE = "external";
    private static readonly OVERRIDES_CHANGED_TEXT = "URL override changed";
    private static readonly MARKED_TRANSLATED_TEXT = "Marked as translated";
    private static readonly MARKED_REVIEWED_TEXT = "Marked as reviewed";

    static describe(input: UnsavedEditsInput): UnsavedEdit[] {
        const { loaded, working, typeLabel, fieldLabel } = input;
        const loadedIndex = UnsavedEdits.indexTree(loaded);
        const workingIndex = UnsavedEdits.indexTree(working);
        const moved = MovedNodeIds.between(working, loaded);

        const titleOf = (node: EditorNode): string => node.title || typeLabel(node.type);

        const describeChanges = (current: IndexedNode, before: IndexedNode): string[] => {
            const parts: string[] = [];
            const { node } = current;
            const previous = before.node;

            if ((node.title ?? "") !== (previous.title ?? "")) {
                parts.push(`Title: ${node.title ?? ""}`);
            }
            if (moved.has(node.id)) {
                if (current.index === 0) {
                    let movedText = "Moved to the top of the menu";
                    if (current.parent) {
                        movedText = `Moved to the top of ${titleOf(current.parent)}`;
                    }
                    parts.push(movedText);
                } else {
                    parts.push(`Moved after ${titleOf(current.siblings[current.index - 1])}`);
                }
            }
            if (!UnsavedEdits.isEqual(node.data, previous.data)) {
                let dataText = `${typeLabel(node.type)} changed`;
                if (node.type === UnsavedEdits.EXTERNAL_TYPE) {
                    dataText = `URL: ${String(node.data.url ?? "")}`;
                }
                parts.push(dataText);
            }
            if (Boolean(node.hidden) !== Boolean(previous.hidden)) {
                parts.push(node.hidden ? "Hidden" : "Shown");
            }
            if ((node.openIn ?? "self") !== (previous.openIn ?? "self")) {
                parts.push(
                    node.openIn === "blank" ? "Opens in a new tab" : "Opens in the same tab"
                );
            }
            const previousFieldIds = Object.keys(previous.extensions);
            const currentFieldIds = Object.keys(node.extensions);
            const fieldIds = new Set([...previousFieldIds, ...currentFieldIds]);
            for (const fieldId of fieldIds) {
                if (!UnsavedEdits.isEqual(previous.extensions[fieldId], node.extensions[fieldId])) {
                    parts.push(`${fieldLabel(fieldId)} changed`);
                }
            }
            if (!UnsavedEdits.isEqual(node.overrides, previous.overrides)) {
                parts.push(UnsavedEdits.OVERRIDES_CHANGED_TEXT);
            }
            // A `false` on a flag that was absent is not an edit.
            if (previous.needsTranslation === true && node.needsTranslation === false) {
                parts.push(UnsavedEdits.MARKED_TRANSLATED_TEXT);
            }
            const reviewed =
                (previous.changedBySync === true && node.changedBySync === false) ||
                (previous.movedBySync === true && node.movedBySync === false);
            if (reviewed) {
                parts.push(UnsavedEdits.MARKED_REVIEWED_TEXT);
            }
            return parts;
        };

        const edits: UnsavedEdit[] = [];

        for (const [id, current] of workingIndex) {
            const before = loadedIndex.get(id);
            if (!before) {
                edits.push({ nodeId: id, title: titleOf(current.node), description: "Added" });
                continue;
            }
            const parts = describeChanges(current, before);
            if (parts.length > 0) {
                edits.push({
                    nodeId: id,
                    title: titleOf(current.node),
                    description: parts.join("; ")
                });
            }
        }

        for (const [id, before] of loadedIndex) {
            if (workingIndex.has(id)) {
                continue;
            }
            // A removed subtree is one item, for its top node.
            if (before.parent && !workingIndex.has(before.parent.id)) {
                continue;
            }
            edits.push({ nodeId: id, title: titleOf(before.node), description: "Removed" });
        }

        return edits;
    }

    static asText(edits: UnsavedEdit[]): string {
        return edits.map(edit => `${edit.title} — ${edit.description}`).join("\n");
    }

    private static indexTree(tree: EditorNode[]): Map<string, IndexedNode> {
        const indexed = new Map<string, IndexedNode>();
        const walk = (nodes: EditorNode[], parent: EditorNode | null): void => {
            nodes.forEach((node, index) => {
                indexed.set(node.id, { node, parent, siblings: nodes, index });
                walk(node.children, node);
            });
        };
        walk(tree, null);
        return indexed;
    }

    private static isEqual(a: unknown, b: unknown): boolean {
        if (a === b) {
            return true;
        }
        if (!UnsavedEdits.isObject(a) || !UnsavedEdits.isObject(b)) {
            return false;
        }
        if (Array.isArray(a) !== Array.isArray(b)) {
            return false;
        }
        const keys = Object.keys(a);
        if (keys.length !== Object.keys(b).length) {
            return false;
        }
        return keys.every(key => Object.hasOwn(b, key) && UnsavedEdits.isEqual(a[key], b[key]));
    }

    private static isObject(value: unknown): value is Record<string, unknown> {
        return typeof value === "object" && value !== null;
    }
}
