import type { NodeDto } from "@webiny/admin-ui";
import type { EditorNode, NodeKindResolver } from "./EditorNode.js";
import { canHaveChildren } from "./canMoveTo.js";

const ROOT_ID = "0";

export interface EditorTreeRowData {
    kind: "node" | "generated" | "showAll";
    nodeId: string;
    generatedKey?: string;
}

export interface GeneratedRow {
    key: string;
    title: string;
    url: string | null;
}

/** `showAllCount` set means a "Show all (n)" row. */
export interface GeneratedRows {
    placement: "children" | "inline";
    rows: GeneratedRow[];
    showAllCount: number | null;
}

export interface ToTreeNodesInput {
    tree: EditorNode[];
    kinds: NodeKindResolver;
    selectedId: string | null;
    /** List node id to the rows to show. */
    generated: Record<string, GeneratedRows>;
    showGenerated: boolean;
    /** Search result including ancestors; null = all. */
    filterIds: ReadonlySet<string> | null;
}

export const toTreeNodes = (input: ToTreeNodesInput): NodeDto<EditorTreeRowData>[] => {
    const { tree, kinds, selectedId, generated, showGenerated, filterIds } = input;
    const result: NodeDto<EditorTreeRowData>[] = [];

    const push = (dto: NodeDto<EditorTreeRowData>): void => {
        if (!filterIds || filterIds.has(dto.id)) {
            result.push(dto);
        }
    };

    const pushGenerated = (node: EditorNode, rows: GeneratedRows, parentId: string): void => {
        for (const row of rows.rows) {
            push({
                id: `gen:${node.id}:${row.key}`,
                label: row.title,
                parentId,
                droppable: false,
                data: { kind: "generated", nodeId: node.id, generatedKey: row.key }
            });
        }
        if (rows.showAllCount !== null) {
            push({
                id: `all:${node.id}`,
                label: `Show all (${rows.showAllCount})`,
                parentId,
                droppable: false,
                data: { kind: "showAll", nodeId: node.id }
            });
        }
    };

    const walk = (nodes: EditorNode[], parentId: string): void => {
        for (const node of nodes) {
            const rows = Object.hasOwn(generated, node.id) ? generated[node.id] : undefined;
            push({
                id: node.id,
                label: node.title ?? node.type,
                parentId,
                droppable:
                    canHaveChildren(node, kinds) ||
                    node.children.length > 0 ||
                    rows?.placement === "children",
                active: node.id === selectedId,
                data: { kind: "node", nodeId: node.id }
            });
            walk(node.children, node.id);
            if (showGenerated && rows) {
                pushGenerated(node, rows, rows.placement === "children" ? node.id : parentId);
            }
        }
    };

    walk(tree, ROOT_ID);
    return result;
};
