import type { NodeDto } from "@webiny/admin-ui";
import { EditorTreeMoves } from "~/admin/domain/menuTree/EditorTreeMoves.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorTreeRowData } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { TreeDropTarget } from "./abstractions.js";

export class TreeDrop {
    static readonly ROOT_ID = "0";

    // Index 0 here; the exact index is checked on drop.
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

    static parentId(dropTargetId: string): string | null {
        return dropTargetId === TreeDrop.ROOT_ID ? null : dropTargetId;
    }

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
