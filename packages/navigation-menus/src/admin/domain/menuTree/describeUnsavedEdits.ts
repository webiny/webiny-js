import type { EditorNode } from "./EditorNode.js";
import { movedNodeIds } from "~/shared/movedNodeIds.js";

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

const EXTERNAL_TYPE = "external";
const OVERRIDES_CHANGED_TEXT = "URL override changed";
const MARKED_TRANSLATED_TEXT = "Marked as translated";
const MARKED_REVIEWED_TEXT = "Marked as reviewed";

const indexTree = (tree: EditorNode[]): Map<string, IndexedNode> => {
    const indexed = new Map<string, IndexedNode>();
    const walk = (nodes: EditorNode[], parent: EditorNode | null): void => {
        nodes.forEach((node, index) => {
            indexed.set(node.id, { node, parent, siblings: nodes, index });
            walk(node.children, node);
        });
    };
    walk(tree, null);
    return indexed;
};

const isEqual = (a: unknown, b: unknown): boolean => {
    if (a === b) {
        return true;
    }
    if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
        return false;
    }
    if (Array.isArray(a) !== Array.isArray(b)) {
        return false;
    }
    const left = a as Record<string, unknown>;
    const right = b as Record<string, unknown>;
    const keys = Object.keys(left);
    if (keys.length !== Object.keys(right).length) {
        return false;
    }
    return keys.every(key => Object.hasOwn(right, key) && isEqual(left[key], right[key]));
};

export const describeUnsavedEdits = (input: UnsavedEditsInput): UnsavedEdit[] => {
    const { loaded, working, typeLabel, fieldLabel } = input;
    const loadedIndex = indexTree(loaded);
    const workingIndex = indexTree(working);
    const moved = movedNodeIds(working, loaded);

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
        if (!isEqual(node.data, previous.data)) {
            let dataText = `${typeLabel(node.type)} changed`;
            if (node.type === EXTERNAL_TYPE) {
                dataText = `URL: ${String(node.data.url ?? "")}`;
            }
            parts.push(dataText);
        }
        if (Boolean(node.hidden) !== Boolean(previous.hidden)) {
            parts.push(node.hidden ? "Hidden" : "Shown");
        }
        if ((node.openIn ?? "self") !== (previous.openIn ?? "self")) {
            parts.push(node.openIn === "blank" ? "Opens in a new tab" : "Opens in the same tab");
        }
        const fieldIds = new Set([
            ...Object.keys(previous.extensions),
            ...Object.keys(node.extensions)
        ]);
        for (const fieldId of fieldIds) {
            if (!isEqual(previous.extensions[fieldId], node.extensions[fieldId])) {
                parts.push(`${fieldLabel(fieldId)} changed`);
            }
        }
        if (!isEqual(node.overrides, previous.overrides)) {
            parts.push(OVERRIDES_CHANGED_TEXT);
        }
        // A `false` on a flag that was absent is not an edit.
        if (previous.needsTranslation === true && node.needsTranslation === false) {
            parts.push(MARKED_TRANSLATED_TEXT);
        }
        const reviewed =
            (previous.changedBySync === true && node.changedBySync === false) ||
            (previous.movedBySync === true && node.movedBySync === false);
        if (reviewed) {
            parts.push(MARKED_REVIEWED_TEXT);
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
};

export const unsavedEditsAsText = (edits: UnsavedEdit[]): string =>
    edits.map(edit => `${edit.title} — ${edit.description}`).join("\n");
