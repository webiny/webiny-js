import type { ZodType } from "zod";
import type { NavigationOverridableSetting } from "~/api/contracts/SettingsField/types.js";
import type { NavigationResolvedSettings } from "~/api/contracts/SettingsField/types.js";

export interface NavigationMenuNode {
    id: string;
    type: string;
    title?: string;
    targetTitle?: string;
    hidden?: boolean;
    openIn?: "self" | "blank";
    data: Record<string, unknown>;
    overrides?: Record<string, unknown>;
    extensions: Record<string, unknown>;
    expandPlacement?: "children" | "inline";
    children: NavigationMenuNode[];
    sourceNodeId?: string;
    movedBySync?: boolean;
    excludedFromSync?: boolean;
    // Tombstones only: the next sync adds the source node back.
    restorePending?: true;
    needsTranslation?: boolean;
    missingTranslation?: boolean;
    changedBySync?: boolean;
    sourceTitleBefore?: string;
    sourceTextHash?: string;
}

export interface NavigationNodeTypeContext {
    language?: string;
    settings(nodeId: string): NavigationResolvedSettings;
    // Keys are shared by all node types, so each key starts with its node type.
    once<T>(key: string, read: () => Promise<T>): Promise<T>;
}

export interface NavigationNodeResolution {
    nodeId: string;
    title?: string;
    url?: string;
    live: boolean;
}

export interface NavigationGeneratedNode {
    key: string;
    type: string;
    title: string;
    url?: string;
    watchIds: string[];
}

export type NavigationNodeQueryArea = "conditions" | "order" | "limit";

export interface NavigationNodeQueryError {
    code: "fieldRemoved" | "fieldTypeChanged" | "operatorNotAllowed";
    field: string;
    area?: NavigationNodeQueryArea;
    message: string;
}

export interface NavigationNodeExpansion {
    nodeId: string;
    nodes: NavigationGeneratedNode[];
    error?: NavigationNodeQueryError;
    totalCount?: number;
}

export interface NavigationNodeDataIssue {
    nodeId: string;
    path: string;
    message: string;
}

export interface NavigationNodeLanguageMapping {
    nodeId: string;
    data: Record<string, unknown> | null;
    title?: string;
}

export interface INavigationNodeType {
    readonly type: string;
    readonly label: string;
    readonly group?: string;
    readonly languageAware: boolean;
    readonly expands: boolean;
    readonly dataSchema: ZodType<Record<string, unknown>>;
    readonly overridableSettings?: NavigationOverridableSetting[];
    readonly linkless?: boolean;
    titleRequired(node: NavigationMenuNode): boolean;
    allowsChildren(node: NavigationMenuNode): boolean;
    watchIds(node: NavigationMenuNode): string[];
    /*
     * Also receives hidden nodes. Bad node data must give `live: false`: a throw fails the whole
     * menu's build. Storage failures still throw.
     */
    resolve(
        nodes: NavigationMenuNode[],
        context: NavigationNodeTypeContext
    ): Promise<NavigationNodeResolution[]>;
    expand?(
        nodes: NavigationMenuNode[],
        context: NavigationNodeTypeContext
    ): Promise<NavigationNodeExpansion[]>;
    mapToLanguage?(
        nodes: NavigationMenuNode[],
        language: string
    ): Promise<NavigationNodeLanguageMapping[]>;
    describe?(input: Record<string, unknown>): Promise<Record<string, unknown>>;
    // Receives only nodes whose data passed `dataSchema`.
    validate?(nodes: NavigationMenuNode[]): Promise<NavigationNodeDataIssue[]>;
    // Called once per build with all nodes of this type.
    fingerprint?(nodes: NavigationMenuNode[]): Promise<Record<string, string>>;
}
