import type { ZodType } from "zod";
import type { NavigationOverridableSetting } from "~/api/contracts/SettingsField/types.js";
import type { NavigationResolvedSettings } from "~/api/contracts/SettingsField/types.js";

export interface NavigationMenuNode {
    id: string;
    type: string;
    title?: string;
    /** The target's title when it was picked. Display only. */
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
    /** On a tombstone only: restored, the next sync adds its source node back. */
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
    /*
     * Runs `read` once per key for all menus of one build. Keys are shared by all node types, so
     * each key starts with its node type.
     */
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
    /** The part of the rule that is invalid; omitted when the type cannot tell. */
    area?: NavigationNodeQueryArea;
    message: string;
}

export interface NavigationNodeExpansion {
    nodeId: string;
    nodes: NavigationGeneratedNode[];
    error?: NavigationNodeQueryError;
    /** How many items match the query, beyond `limit`; omitted when the type cannot tell. Read by the admin preview only. */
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
    /** The mapped target's title. */
    title?: string;
}

export interface INavigationNodeType {
    readonly type: string;
    readonly label: string;
    /** Label of the providing app for the type picker, e.g. "Website Builder". */
    readonly group?: string;
    readonly languageAware: boolean;
    readonly expands: boolean;
    readonly dataSchema: ZodType<Record<string, unknown>>;
    readonly overridableSettings?: NavigationOverridableSetting[];
    /** Nodes of this type never have a URL, such as groups. */
    readonly linkless?: boolean;
    titleRequired(node: NavigationMenuNode): boolean;
    allowsChildren(node: NavigationMenuNode): boolean;
    watchIds(node: NavigationMenuNode): string[];
    /**
     * Also receives hidden nodes, for their title only. Bad node data must give `live: false`
     * instead of a throw, which fails the whole menu's build. Storage failures still throw.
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
    /** Receives only nodes whose data passed `dataSchema`. */
    validate?(nodes: NavigationMenuNode[]): Promise<NavigationNodeDataIssue[]>;
    /**
     * Parts this type adds to the build fingerprint, such as a hash of the models its nodes use;
     * called once per build with all nodes of this type.
     */
    fingerprint?(nodes: NavigationMenuNode[]): Promise<Record<string, string>>;
}
