import type { NodeDto } from "@webiny/admin-ui";
import type { EditorNode, NodeKindResolver } from "./EditorNode.js";
import { canHaveChildren } from "./canMoveTo.js";

const ROOT_ID = "0";
// Placeholders (designer list, plan 7c Task 15).
const PREVIEW_FAILED_TEXT = "Couldn't load the preview.";

const previewReadText = (readLabel: string | null): string =>
    readLabel === null
        ? "Preview · may differ from the live menu"
        : `Preview from ${readLabel} · may differ from the live menu`;

export interface EditorTreeRowData {
    kind: "node" | "generated" | "showAll" | "previewInfo";
    nodeId: string;
    generatedKey?: string;
    /** A preview row's URL; null when it has none. */
    url?: string | null;
    /** A list node whose preview read runs: admin-ui `Tree` shows a spinner on its arrow. */
    loading?: boolean;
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

/** Where a list node's preview read stands; `readLabel` is the read's time as shown. */
export interface ListPreviewState {
    status: "loading" | "failed" | "loaded";
    readLabel: string | null;
}

export interface ToTreeNodesInput {
    tree: EditorNode[];
    kinds: NodeKindResolver;
    selectedId: string | null;
    /** List node id to the rows to show. */
    generated: Record<string, GeneratedRows>;
    expandedIds: ReadonlySet<string>;
    /** List node id to its preview state; a list node without one has no preview. */
    previewStates: Record<string, ListPreviewState>;
    /** `canEdit("menu")`: without it list nodes have no arrow and no preview. */
    previewsEnabled: boolean;
    /** Search result including ancestors; null = all. */
    filterIds: ReadonlySet<string> | null;
}

/**
 * The tree rows. An expanded list node shows its preview one level in, whatever its placement:
 * an info row, the rows, then "Show all (n)". Preview rows are never search hits: they show only
 * under a list node that is shown.
 */
export const toTreeNodes = (input: ToTreeNodesInput): NodeDto<EditorTreeRowData>[] => {
    const { tree, kinds, selectedId, generated, expandedIds, previewStates, previewsEnabled } =
        input;
    const { filterIds } = input;
    const result: NodeDto<EditorTreeRowData>[] = [];

    const pushPreview = (node: EditorNode, state: ListPreviewState): void => {
        if (state.status === "loading") {
            return;
        }
        result.push({
            id: `info:${node.id}`,
            label:
                state.status === "failed" ? PREVIEW_FAILED_TEXT : previewReadText(state.readLabel),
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
                data: { kind: "generated", nodeId: node.id, generatedKey: row.key, url: row.url }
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
            const state =
                isList && Object.hasOwn(previewStates, node.id) ? previewStates[node.id] : null;
            const expanded = expandedIds.has(node.id);
            result.push({
                id: node.id,
                label: node.title ?? node.type,
                parentId,
                droppable: canHaveChildren(node, kinds) || node.children.length > 0 || isList,
                active: node.id === selectedId,
                data: {
                    kind: "node",
                    nodeId: node.id,
                    ...(expanded && state?.status === "loading" ? { loading: true } : {})
                }
            });
            walk(node.children, node.id);
            if (expanded && state) {
                pushPreview(node, state);
            }
        }
    };

    walk(tree, ROOT_ID);
    return result;
};
