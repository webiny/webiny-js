import type { NodeDto } from "@webiny/admin-ui";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { EditorTreeRowData } from "~/admin/domain/menuTree/EditorTreeRows.js";
import type { RowTag } from "~/admin/presentation/MenuEditor/RowFlags.js";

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

/** The key of a keydown on the tree wrapper itself. */
export interface TreeKeyInput {
    key: string;
    altKey: boolean;
}

/** "empty": the tree has no nodes; "notFound": the search or the copy filter shows none. */
export type NodeTreeBody = "empty" | "notFound" | "tree";

export interface NodeTreeVm {
    rows: NodeDto<EditorTreeRowData>[];
    /** Hand-made nodes by id; preview, info and show-all rows are not in it. */
    nodesById: ReadonlyMap<string, EditorNode>;
    /**
     * Rows without rows under them: admin-ui `Tree` shows no collapse trigger on a locked row, so a
     * leaf has no chevron (a row stays `droppable`, so a node still drops into it). A list node keeps
     * its trigger while previews are on: expanding it loads its preview. The same array while the
     * leaves stay the same: a new one starts the `Tree` over.
     */
    lockedIds: string[];
    /** Expanded list nodes whose preview read runs: the `Tree` shows a spinner on their arrow. */
    loadingIds: string[];
    canMove: boolean;
    /** "<hand-made count> nodes". */
    countText: string;
    body: NodeTreeBody;
    /** The text of the "notFound" body; null for the other bodies. */
    notFoundText: string | null;
    /** The tree's focus target label. */
    label: string;
}

/** What one hand-made row shows besides its title. */
export interface NodeTreeRowVm {
    tags: RowTag[];
    /** The text of a node of an unknown type; null for a known type. */
    hiddenText: string | null;
}

export interface INodeTreePresenter {
    vm: NodeTreeVm;
    row(node: EditorNode): NodeTreeRowVm;
    canDrag(row: NodeDto<EditorTreeRowData>): boolean;
    /**
     * The `Tree`'s `canDrop`: generated and show-all rows take no drop, the root is the top level,
     * the rest is `canMoveTo` with index 0 (the exact index is checked on drop).
     */
    canDrop(target: TreeDropTarget): boolean;
    /** Moves the dragged node; throws `TreeDropRejected` when the editor did not apply the move now. */
    drop(newTree: NodeDto<EditorTreeRowData>[], input: TreeDropInput): void;
    /** Rows the `Tree` does not show (filtered out) keep their open state. */
    changeOpen(openIds: string[]): void;
    /** Selects the node of a hand-made row; false for any other row. */
    selectRow(row: EditorTreeRowData): boolean;
    /**
     * Runs a tree key on the selected row; true when the key's default must be prevented.
     * Alt+arrows always prevent it, even when nothing moves, so the browser's Back / Forward never
     * fires from the tree; plain arrows only when they act. Tab is not a tree key: focus leaves
     * the tree.
     */
    handleTreeKey(input: TreeKeyInput): boolean;
}

export namespace NodeTreePresenter {
    export type Interface = INodeTreePresenter;
    export type ViewModel = NodeTreeVm;
    export type RowViewModel = NodeTreeRowVm;
}
