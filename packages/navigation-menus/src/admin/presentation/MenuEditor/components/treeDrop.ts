import type { NodeDto } from "@webiny/admin-ui";
import { EditorTreeMoves } from "~/admin/domain/menuTree/EditorTreeMoves.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorTreeRowData } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { MenuEditorPresenter } from "../abstractions.js";

/** The admin-ui `Tree` root id; a drop onto it lands on the top level. */
export const TREE_ROOT_ID = "0";

export interface TreeDropInput {
    dragSourceId: string;
    dropTargetId: string;
}

export interface TreeDropTarget {
    dragSourceId: string | undefined;
    dropTargetId: string;
    /** The kind of the drop target row; null for the `Tree` root. */
    dropTargetKind: EditorTreeRowData["kind"] | null;
}

/**
 * The `Tree`'s `canDrop`: generated and show-all rows take no
 * drop, the root is the top level, the rest is `canMoveTo` with index 0 (the exact index is
 * checked on drop).
 */
export const canDropOnRow = (
    tree: EditorNode[],
    kinds: NodeKindResolver,
    target: TreeDropTarget
): boolean => {
    const { dragSourceId, dropTargetId, dropTargetKind } = target;
    if (!dragSourceId) {
        return false;
    }
    if (dropTargetId !== TREE_ROOT_ID && dropTargetKind !== "node") {
        return false;
    }
    const parentId = dropTargetId === TREE_ROOT_ID ? null : dropTargetId;
    return EditorTreeMoves.canMoveTo(tree, dragSourceId, { parentId, index: 0 }, kinds) === null;
};

/** Thrown from `onDrop` so the `Tree` drops its own order (`admin-ui/src/Tree/useTree.ts`). */
export class TreeDropRejected extends Error {
    constructor() {
        super("The tree drop was not applied.");
        this.name = "TreeDropRejected";
    }
}

/**
 * The index of the dropped node among its new siblings: the `kind: "node"` rows before it under
 * the parent row in the tree the `Tree` built (generated and show-all rows and the dragged node
 * itself not counted).
 */
export const dropIndex = (
    newTree: NodeDto<EditorTreeRowData>[],
    dragSourceId: string,
    parentRowId: string
): number => {
    let index = 0;
    for (const row of newTree) {
        if (row.id === dragSourceId) {
            return index;
        }
        if (row.parentId === parentRowId && row.data?.kind === "node") {
            index += 1;
        }
    }
    return index;
};

/** Moves the dragged node; throws `TreeDropRejected` when the presenter did not apply the move now. */
export const handleTreeDrop = (
    newTree: NodeDto<EditorTreeRowData>[],
    options: TreeDropInput,
    presenter: MenuEditorPresenter.Interface
): void => {
    const { dragSourceId, dropTargetId } = options;
    const parentId = dropTargetId === TREE_ROOT_ID ? null : dropTargetId;
    const index = dropIndex(newTree, dragSourceId, dropTargetId);
    if (!presenter.moveNodeTo(dragSourceId, { parentId, index })) {
        throw new TreeDropRejected();
    }
};
