import type { EditorNode } from "./EditorNode.js";
import type { NodePosition } from "./EditorNode.js";
import { findNode } from "./treeQueries.js";
import { findPosition } from "./treeQueries.js";

const siblingsOf = (tree: EditorNode[], parentId: string | null): EditorNode[] =>
    parentId === null ? tree : (findNode(tree, parentId)?.children ?? []);

/** Keeps the parent; null at the first place. */
export const moveUpPosition = (tree: EditorNode[], id: string): NodePosition | null => {
    const position = findPosition(tree, id);
    if (!position || position.index === 0) {
        return null;
    }
    return { parentId: position.parentId, index: position.index - 1 };
};

/** Keeps the parent; null at the last place. */
export const moveDownPosition = (tree: EditorNode[], id: string): NodePosition | null => {
    const position = findPosition(tree, id);
    if (!position) {
        return null;
    }
    if (position.index >= siblingsOf(tree, position.parentId).length - 1) {
        return null;
    }
    return { parentId: position.parentId, index: position.index + 1 };
};

/** Last child of the previous sibling; null for a first child. */
export const indentPosition = (tree: EditorNode[], id: string): NodePosition | null => {
    const position = findPosition(tree, id);
    if (!position || position.index === 0) {
        return null;
    }
    const previous = siblingsOf(tree, position.parentId)[position.index - 1];
    return { parentId: previous.id, index: previous.children.length };
};

/** Right after its parent; null at the top level. */
export const outdentPosition = (tree: EditorNode[], id: string): NodePosition | null => {
    const position = findPosition(tree, id);
    if (!position || position.parentId === null) {
        return null;
    }
    const parentPosition = findPosition(tree, position.parentId);
    if (!parentPosition) {
        return null;
    }
    return { parentId: parentPosition.parentId, index: parentPosition.index + 1 };
};

export const isSamePosition = (tree: EditorNode[], id: string, to: NodePosition): boolean => {
    const position = findPosition(tree, id);
    return !!position && position.parentId === to.parentId && position.index === to.index;
};
