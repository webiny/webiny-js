import { createAbstraction } from "@webiny/feature/admin";
import type { ListNodePreview, ListNodeQueryError } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode, NodeKindResolver } from "~/admin/domain/menuTree/EditorNode.js";
import type { GeneratedRows } from "~/admin/domain/menuTree/toTreeNodes.js";

/** Rows shown under a list node before "Show all (n)" (Decision 15). */
export const PREVIEW_ROWS = 5;

export interface GeneratedRowsRefreshInput {
    menuId: string;
    tree: EditorNode[];
    kinds: NodeKindResolver;
    /** `canEdit("menu")`: without it no preview call and no generated rows. */
    enabled: boolean;
}

export interface GeneratedRowsVm {
    /** List node id to the rows to show. */
    rows: Record<string, GeneratedRows>;
    /** List node id to the returned `nodes.length`. */
    counts: Record<string, number>;
    queryErrors: Record<string, ListNodeQueryError>;
    /** The sum of `nodes.length` over all list nodes. */
    generatedCount: number;
    showGenerated: boolean;
    loading: boolean;
}

export interface IGeneratedRowsPresenter {
    vm: GeneratedRowsVm;
    /** One preview call for the list nodes of the tree; never rejects, an error shows no rows. */
    refresh(input: GeneratedRowsRefreshInput): Promise<void>;
    /** Shows every returned row of the list node. */
    showAll(listNodeId: string): void;
    setShowGenerated(show: boolean): void;
    /**
     * The list preview's answer for the sent node replaces its entry (placement from the node); a
     * refresh started before keeps it (7c review I6b).
     */
    adopt(node: EditorNode, preview: ListNodePreview): void;
    /** The node's last whole preview, `issues` and `totalCount` included; null without one. */
    previewOf(nodeId: string): ListNodePreview | null;
    /**
     * The node's last preview only when it was sent with the node's current `data`, placement and
     * title emptiness; else null.
     */
    previewFor(node: EditorNode): ListNodePreview | null;
    /** Clears the rows and drops a running refresh (called by the editor load). */
    reset(): void;
}

export const GeneratedRowsPresenter = createAbstraction<IGeneratedRowsPresenter>(
    "NavigationMenus/GeneratedRowsPresenter"
);

export namespace GeneratedRowsPresenter {
    export type Interface = IGeneratedRowsPresenter;
    export type ViewModel = GeneratedRowsVm;
}
