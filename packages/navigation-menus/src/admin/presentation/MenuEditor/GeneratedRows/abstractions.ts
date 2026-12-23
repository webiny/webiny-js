import { createAbstraction } from "@webiny/feature/admin";
import type { ListNodePreview } from "~/admin/domain/ListNodePreview.js";
import type { ListNodeQueryError } from "~/admin/domain/ListNodePreview.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { GeneratedRows } from "~/admin/domain/menuTree/EditorTreeRows.js";

export const PREVIEW_ROWS = 5;

export interface GeneratedRowsLoadInput {
    menuId: string;
    nodes: EditorNode[];
    enabled: boolean;
}

export interface GeneratedRowsVm {
    rows: Record<string, GeneratedRows>;
    queryErrors: Record<string, ListNodeQueryError>;
    readAt: Record<string, string>;
    loadingIds: string[];
    failedIds: string[];
    lastCounts: Record<string, number>;
}

export interface IGeneratedRowsPresenter {
    vm: GeneratedRowsVm;
    load(input: GeneratedRowsLoadInput): Promise<void>;
    drop(nodeId: string): void;
    clearCounts(nodeIds: string[]): void;
    showAll(listNodeId: string): void;
    adopt(node: EditorNode, preview: ListNodePreview): void;
    previewFor(node: EditorNode): ListNodePreview | null;
    reset(): void;
}

export const GeneratedRowsPresenter = createAbstraction<IGeneratedRowsPresenter>(
    "NavigationMenus/GeneratedRowsPresenter"
);

export namespace GeneratedRowsPresenter {
    export type Interface = IGeneratedRowsPresenter;
    export type ViewModel = GeneratedRowsVm;
}
