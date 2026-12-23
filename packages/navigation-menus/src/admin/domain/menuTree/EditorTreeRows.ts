import type { NodeDto } from "@webiny/admin-ui";
import type { EditorNode } from "./EditorNode.js";
import type { NodeKindResolver } from "./EditorNode.js";
import { EditorTree } from "./EditorTree.js";

export interface EditorTreeRowData {
    kind: "node" | "generated" | "showAll" | "previewInfo";
    nodeId: string;
    url?: string | null;
}

export interface GeneratedRow {
    key: string;
    title: string;
    url: string | null;
}

export interface GeneratedRows {
    rows: GeneratedRow[];
    showAllCount: number | null;
}

export interface ListPreviewState {
    status: "loading" | "failed" | "loaded";
    readLabel: string | null;
}

export interface EditorTreeRowsInput {
    tree: EditorNode[];
    kinds: NodeKindResolver;
    nodeLabel: (node: EditorNode) => string;
    selectedId: string | null;
    generated: Record<string, GeneratedRows>;
    expandedIds: ReadonlySet<string>;
    previewStates: Record<string, ListPreviewState>;
    previewsEnabled: boolean;
    filterIds: ReadonlySet<string> | null;
}

// Preview rows are never search hits: they show only under a list node that is shown.
export class EditorTreeRows {
    private static readonly ROOT_ID = "0";
    private static readonly PREVIEW_FAILED_TEXT = "Couldn't load the preview.";

    static from(input: EditorTreeRowsInput): NodeDto<EditorTreeRowData>[] {
        const { tree, kinds, selectedId, generated, expandedIds, previewStates, previewsEnabled } =
            input;
        const { filterIds, nodeLabel } = input;
        const result: NodeDto<EditorTreeRowData>[] = [];

        const pushPreview = (node: EditorNode, state: ListPreviewState): void => {
            if (state.status === "loading") {
                return;
            }
            let label = EditorTreeRows.PREVIEW_FAILED_TEXT;
            if (state.status !== "failed") {
                label = EditorTreeRows.previewReadText(state.readLabel);
            }
            result.push({
                id: `info:${node.id}`,
                label,
                parentId: node.id,
                droppable: false,
                data: { kind: "previewInfo", nodeId: node.id }
            });
            const rows = Object.hasOwn(generated, node.id) ? generated[node.id] : undefined;
            if (state.status === "failed" || !rows) {
                return;
            }
            for (const row of rows.rows) {
                result.push({
                    id: `gen:${node.id}:${row.key}`,
                    label: row.title,
                    parentId: node.id,
                    droppable: false,
                    data: {
                        kind: "generated",
                        nodeId: node.id,
                        url: row.url
                    }
                });
            }
            if (rows.showAllCount !== null) {
                result.push({
                    id: `all:${node.id}`,
                    label: `Show all (${rows.showAllCount})`,
                    parentId: node.id,
                    droppable: false,
                    data: { kind: "showAll", nodeId: node.id }
                });
            }
        };

        const walk = (nodes: EditorNode[], parentId: string): void => {
            for (const node of nodes) {
                if (filterIds && !filterIds.has(node.id)) {
                    continue;
                }
                const isList = previewsEnabled && kinds.expands(node.type);
                let state: ListPreviewState | null = null;
                if (isList && Object.hasOwn(previewStates, node.id)) {
                    state = previewStates[node.id];
                }
                const expanded = expandedIds.has(node.id);
                const canHaveChildren = EditorTree.canHaveChildren(node, kinds);
                result.push({
                    id: node.id,
                    label: nodeLabel(node),
                    parentId,
                    droppable: canHaveChildren || node.children.length > 0 || isList,
                    active: node.id === selectedId,
                    data: { kind: "node", nodeId: node.id }
                });
                walk(node.children, node.id);
                if (expanded && state) {
                    pushPreview(node, state);
                }
            }
        };

        walk(tree, EditorTreeRows.ROOT_ID);
        return result;
    }

    private static previewReadText(readLabel: string | null): string {
        if (readLabel === null) {
            return "Preview · may differ from the live menu";
        }
        return `Preview from ${readLabel} · may differ from the live menu`;
    }
}
