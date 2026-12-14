import { MAX_NODE_DEPTH } from "~/shared/menuTree.js";
import type { EditorNode } from "./EditorNode.js";
import type { NodeKindResolver } from "./EditorNode.js";
import type { NodePosition } from "./EditorNode.js";
import { EditorTree } from "./EditorTree.js";

export type MoveRefusal = "self" | "descendant" | "notAContainer" | "tooDeep";

/** Where a node of the editor's menu tree can move, and whether a move is allowed. */
export class EditorTreeMoves {
    /** Keeps the parent; null at the first place. */
    static moveUpPosition(tree: EditorNode[], id: string): NodePosition | null {
        const position = EditorTree.findPosition(tree, id);
        if (!position || position.index === 0) {
            return null;
        }
        return { parentId: position.parentId, index: position.index - 1 };
    }

    /** Keeps the parent; null at the last place. */
    static moveDownPosition(tree: EditorNode[], id: string): NodePosition | null {
        const position = EditorTree.findPosition(tree, id);
        if (!position) {
            return null;
        }
        const siblings = EditorTreeMoves.siblingsOf(tree, position.parentId);
        if (position.index >= siblings.length - 1) {
            return null;
        }
        return { parentId: position.parentId, index: position.index + 1 };
    }

    /** Last child of the previous sibling; null for a first child. */
    static indentPosition(tree: EditorNode[], id: string): NodePosition | null {
        const position = EditorTree.findPosition(tree, id);
        if (!position || position.index === 0) {
            return null;
        }
        const previous = EditorTreeMoves.siblingsOf(tree, position.parentId)[position.index - 1];
        return { parentId: previous.id, index: previous.children.length };
    }

    /** Right after its parent; null at the top level. */
    static outdentPosition(tree: EditorNode[], id: string): NodePosition | null {
        const position = EditorTree.findPosition(tree, id);
        if (!position || position.parentId === null) {
            return null;
        }
        const parentPosition = EditorTree.findPosition(tree, position.parentId);
        if (!parentPosition) {
            return null;
        }
        return { parentId: parentPosition.parentId, index: parentPosition.index + 1 };
    }

    static isSamePosition(tree: EditorNode[], id: string, to: NodePosition): boolean {
        const position = EditorTree.findPosition(tree, id);
        return !!position && position.parentId === to.parentId && position.index === to.index;
    }

    /** null = allowed. */
    static canMoveTo(
        tree: EditorNode[],
        id: string,
        to: NodePosition,
        kinds: NodeKindResolver
    ): MoveRefusal | null {
        const node = EditorTree.findNode(tree, id);
        if (!node) {
            return "notAContainer";
        }
        if (to.parentId === null) {
            return EditorTree.subtreeHeight(node) > MAX_NODE_DEPTH ? "tooDeep" : null;
        }
        if (to.parentId === id) {
            return "self";
        }
        if (EditorTree.findNode(node.children, to.parentId)) {
            return "descendant";
        }
        const parent = EditorTree.findNode(tree, to.parentId);
        if (!parent || !EditorTree.canHaveChildren(parent, kinds)) {
            return "notAContainer";
        }
        // The moved node takes depth parent + 1; its deepest descendant ends at that + height - 1.
        const deepest = EditorTree.depthOf(tree, to.parentId) + EditorTree.subtreeHeight(node);
        return deepest > MAX_NODE_DEPTH ? "tooDeep" : null;
    }

    private static siblingsOf(tree: EditorNode[], parentId: string | null): EditorNode[] {
        if (parentId === null) {
            return tree;
        }
        return EditorTree.findNode(tree, parentId)?.children ?? [];
    }
}
