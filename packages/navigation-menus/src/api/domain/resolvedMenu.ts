import type { NavigationNodeQueryArea } from "~/api/contracts/NodeType/types.js";

/** The website shape of a menu. */
export interface ResolvedNavigationNode {
    id: string;
    type: string;
    title: string;
    url: string | null;
    path: string | null;
    openIn?: "self" | "blank";
    generated: boolean;
    extensions: Record<string, unknown>;
    children: ResolvedNavigationNode[];
}

export interface ResolvedNavigationMenu {
    slug: string;
    language?: string;
    nodes: ResolvedNavigationNode[];
}

export type NavigationNodeIssueCode =
    | "urlNotBuilt"
    | "notLive"
    | "unknownType"
    | "queryInvalid"
    | "generatedUrlNotBuilt";

export interface NavigationNodeIssue {
    code: NavigationNodeIssueCode;
    reason?: string;
    field?: string;
    area?: NavigationNodeQueryArea;
    count?: number;
}

export type NavigationNodeIssues = Record<string, NavigationNodeIssue[]>;

export interface NavigationTargetTitle {
    type: string;
    data: Record<string, unknown>;
    title: string;
}

// Node id to the title of the target the node had when it was built.
export type NavigationTargetTitles = Record<string, NavigationTargetTitle>;

export interface NavigationBuildFingerprint {
    nodeTypes: Record<string, string>;
    nodeFields: string;
    settings: string;
    /** Keys are "<nodeType>:<part>". */
    contributions: Record<string, string>;
}
