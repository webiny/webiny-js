import type { NavigationNodeQueryArea } from "~/api/contracts/NodeType/types.js";

/** The website shape of a menu (spec 5.10). */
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

export interface NavigationBuildFingerprint {
    nodeTypes: Record<string, string>;
    nodeFields: string;
    settings: string;
    /** Keys are "<nodeType>:<part>". */
    contributions: Record<string, string>;
}
