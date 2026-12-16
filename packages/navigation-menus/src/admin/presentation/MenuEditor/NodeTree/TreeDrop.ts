import type { NodeDto } from "@webiny/admin-ui";
import { EditorTreeMoves } from "~/admin/domain/menuTree/EditorTreeMoves.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorTreeRowData } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { TreeDropTarget } from "./abstractions.js";

/** A drag and drop of the admin-ui `Tree`, read in terms of the editor tree. */
export class TreeDrop {
    /** The admin-ui `Tree` root id; a drop onto it lands on the top level. */
    static readonly ROOT_ID = "0";

    /**
     * Generated and show-all rows take no drop, the root is the top level, the rest is
     * `canMoveTo` with index 0 (the exact index is checked on drop).
     */
    static allowed(tree: EditorNode[], kinds: NodeKindResolver, target: TreeDropTarget): boolean {
        const { dragSourceId, dropTargetId, dropTargetKind } = target;
        if (!dragSourceId) {
            return false;
        }
        if (dropTargetId !== TreeDrop.ROOT_ID && dropTargetKind !== "node") {
            return false;
        }
        const parentId = TreeDrop.parentId(dropTargetId);
        return (
            EditorTreeMoves.canMoveTo(tree, dragSourceId, { parentId, index: 0 }, kinds) === null
        );
    }

    /** The parent node id of a drop target row; null for the root. */
    static parentId(dropTargetId: string): string | null {
        return dropTargetId === TreeDrop.ROOT_ID ? null : dropTargetId;
    }

    /**
     * The index of the dropped node among its new siblings: the `kind: "node"` rows before it under
     * the parent row in the tree the `Tree` built (generated and show-all rows and the dragged node
     * itself not counted).
     */
    static index(
        newTree: NodeDto<EditorTreeRowData>[],
        dragSourceId: string,
        parentRowId: string
    ): number {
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
    }
}
