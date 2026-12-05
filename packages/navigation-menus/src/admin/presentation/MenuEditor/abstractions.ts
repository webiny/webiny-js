import type React from "react";
import { createAbstraction } from "@webiny/feature/admin";
import type { NodeTypeConfig } from "~/admin/config/types.js";
import type { EditorNode } from "~/admin/domain/menuTree/EditorNode.js";
import type { NodeFieldsData } from "~/admin/domain/NodeFieldDefinition.js";
import type { EditorHost } from "./EditorHost.js";
import type { EditorNotifier } from "./EditorNotifier.js";

/** The editor route params. */
export interface MenuEditorLoadInput {
    menuId: string;
    revision: string | null;
}

/** A server node type with its admin registration, when there is one (Decision 4). */
export interface EditorNodeType {
    type: string;
    label: string;
    group: string | null;
    expands: boolean;
    icon: React.ReactElement | null;
    description: string | null;
    config: NodeTypeConfig | null;
}

export type EditorStatus = "draft" | "published" | "unpublished" | "changesPending";

export interface ViewedRevision {
    id: string;
    version: number;
    status: string;
}

export interface LanguageSwitchOption {
    menuId: string;
    label: string;
    current: boolean;
}

export type EditorReadOnlyReason = "permission" | "revision" | "duplicating";

export interface MenuEditorVm {
    loading: boolean;
    loadError: string | null;
    menuId: string;
    title: string;
    language: string | null;
    languageLabel: string;
    status: EditorStatus;
    latestRevisionId: string | null;
    publishedRevisionId: string | null;
    isCopy: boolean;
    sourceLanguageLabel: string | null;
    syncMode: string | null;
    readOnly: boolean;
    readOnlyReason: EditorReadOnlyReason | null;
    viewingRevision: ViewedRevision | null;
    dirty: boolean;
    saving: boolean;
    tree: EditorNode[];
    selectedId: string | null;
    expandedIds: string[];
    nodeTypes: EditorNodeType[];
    nodeFields: NodeFieldsData;
    languageOptions: LanguageSwitchOption[];
    canEdit: boolean;
    canPublish: boolean;
    canUnpublish: boolean;
    canDelete: boolean;
}

export interface IMenuEditorPresenter extends EditorHost {
    vm: MenuEditorVm;
    setNotifier(notifier: EditorNotifier): void;
    setNodeTypeConfigs(configs: NodeTypeConfig[]): void;
    load(input: MenuEditorLoadInput): Promise<void>;
    /** Opens the node's ancestors. */
    select(nodeId: string | null): void;
    setExpandedIds(ids: string[]): void;
    dispose(): void;
}

export const MenuEditorPresenter = createAbstraction<IMenuEditorPresenter>(
    "NavigationMenus/MenuEditorPresenter"
);

export namespace MenuEditorPresenter {
    export type Interface = IMenuEditorPresenter;
    export type ViewModel = MenuEditorVm;
}
