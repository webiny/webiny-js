import { createAbstraction } from "@webiny/feature/admin";
import type { ListNodePreview, ListNodeQueryError } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { GeneratedRows } from "~/admin/domain/menuTree/toTreeNodes.js";

/** Rows shown under a list node before "Show all (n)" (Decision 15). */
export const PREVIEW_ROWS = 5;

export interface GeneratedRowsLoadInput {
    menuId: string;
    /** The list nodes to read, in one call; sent as they are. */
    nodes: EditorNode[];
    /** `canEdit("menu")`: without it no preview call. */
    enabled: boolean;
}

export interface GeneratedRowsVm {
    /** List node id to the rows to show: the first ones, then "Show all (n)" until `showAll`. */
    rows: Record<string, GeneratedRows>;
    queryErrors: Record<string, ListNodeQueryError>;
    /** List node id to the ISO time of the read its rows come from. */
    readAt: Record<string, string>;
    /** List nodes whose read runs. */
    loadingIds: string[];
    /** List nodes whose last read failed; they have no rows. */
    failedIds: string[];
    /**
     * List node id to the generated count of its last read (`showAllCount ?? rows.length`); kept
     * when a collapse drops the rows (plan 9 Decision 15).
     */
    lastCounts: Record<string, number>;
}

export interface IGeneratedRowsPresenter {
    vm: GeneratedRowsVm;
    /**
     * One preview call for the list nodes; never rejects. A failure, or an answer without a node's
     * preview, marks that node failed.
     */
    load(input: GeneratedRowsLoadInput): Promise<void>;
    /**
     * Removes the node's entry and state, but not its last count (a collapse); its part of a running
     * load is ignored when it returns.
     */
    drop(nodeId: string): void;
    /** Forgets the nodes' last counts: a type change, a removal or a data change. */
    clearCounts(nodeIds: string[]): void;
    /** Shows every returned row of the list node. */
    showAll(listNodeId: string): void;
    /**
     * The list preview's answer for the sent node replaces its entry, expanded or not; a load of
     * the node started before keeps it (7c review I6b).
     */
    adopt(node: EditorNode, preview: ListNodePreview): void;
    /**
     * The node's last preview only when it was sent with the node's current `data`, placement and
     * title emptiness; else null.
     */
    previewFor(node: EditorNode): ListNodePreview | null;
    /** Clears every entry and drops running loads (called by the editor load). */
    reset(): void;
}

export const GeneratedRowsPresenter = createAbstraction<IGeneratedRowsPresenter>(
    "NavigationMenus/GeneratedRowsPresenter"
);

export namespace GeneratedRowsPresenter {
    export type Interface = IGeneratedRowsPresenter;
    export type ViewModel = GeneratedRowsVm;
}
