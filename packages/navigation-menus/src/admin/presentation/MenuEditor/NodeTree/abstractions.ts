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
    dropTargetKind: EditorTreeRowData["kind"] | null;
}

export interface TreeKeyInput {
    key: string;
    altKey: boolean;
}

export type NodeTreeBody = "empty" | "notFound" | "tree";

export interface NodeTreeVm {
    rows: NodeDto<EditorTreeRowData>[];
    nodesById: ReadonlyMap<string, EditorNode>;
    /*
     * admin-ui `Tree` shows no collapse trigger on a locked row, so leaves are locked (and stay
     * droppable). The same array while the leaves stay the same: a new one starts the `Tree` over.
     */
    lockedIds: string[];
    loadingIds: string[];
    countText: string;
    body: NodeTreeBody;
    notFoundText: string | null;
    label: string;
}

export interface NodeTreeRowVm {
    tags: RowTag[];
    hiddenText: string | null;
}

export interface INodeTreePresenter {
    vm: NodeTreeVm;
    row(node: EditorNode): NodeTreeRowVm;
    canDrag(row: NodeDto<EditorTreeRowData>): boolean;
    canDrop(target: TreeDropTarget): boolean;
    drop(newTree: NodeDto<EditorTreeRowData>[], input: TreeDropInput): void;
    changeOpen(openIds: string[]): void;
    selectRow(row: EditorTreeRowData): boolean;
    /*
     * Alt+arrows always prevent the default, so the browser's Back / Forward never fires from the
     * tree.
     */
    handleTreeKey(input: TreeKeyInput): boolean;
}

export namespace NodeTreePresenter {
    export type Interface = INodeTreePresenter;
    export type ViewModel = NodeTreeVm;
    export type RowViewModel = NodeTreeRowVm;
}
