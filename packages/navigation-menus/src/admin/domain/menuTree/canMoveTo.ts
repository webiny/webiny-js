import { MAX_NODE_DEPTH } from "~/shared/menuTree.js";
import type { EditorNode } from "./EditorNode.js";
import type { NodeKindResolver } from "./EditorNode.js";
import type { NodePosition } from "./EditorNode.js";
import { depthOf } from "./treeQueries.js";
import { findNode } from "./treeQueries.js";
import { subtreeHeight } from "./treeQueries.js";

export type MoveRefusal = "self" | "descendant" | "notAContainer" | "tooDeep";

/** A known type that does not expand. */
export const canHaveChildren = (node: EditorNode, kinds: NodeKindResolver): boolean =>
    kinds.isKnown(node.type) && !kinds.expands(node.type);

/** null = allowed. */
export const canMoveTo = (
    tree: EditorNode[],
    id: string,
    to: NodePosition,
    kinds: NodeKindResolver
): MoveRefusal | null => {
    const node = findNode(tree, id);
    if (!node) {
        return "notAContainer";
    }
    if (to.parentId === null) {
        return subtreeHeight(node) > MAX_NODE_DEPTH ? "tooDeep" : null;
    }
    if (to.parentId === id) {
        return "self";
    }
    if (findNode(node.children, to.parentId)) {
        return "descendant";
    }
    const parent = findNode(tree, to.parentId);
    if (!parent || !canHaveChildren(parent, kinds)) {
        return "notAContainer";
    }
    // The moved node takes depth parent + 1; its deepest descendant ends at that + height - 1.
    const deepest = depthOf(tree, to.parentId) + subtreeHeight(node);
    return deepest > MAX_NODE_DEPTH ? "tooDeep" : null;
};
