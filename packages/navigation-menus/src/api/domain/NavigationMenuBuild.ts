import type { FlatNode } from "./FlatNodes.js";
import type { NavigationBuildFingerprint } from "./resolvedMenu.js";
import type { NavigationNodeIssues } from "./resolvedMenu.js";
import type { ResolvedNavigationNode } from "./resolvedMenu.js";

export interface NavigationMenuBuildKey {
    slug: string;
    language?: string;
}

export interface NavigationMenuBuild extends NavigationMenuBuildKey {
    menuId: string;
    groupId: string;
    fingerprint: NavigationBuildFingerprint;
    resolvedNodes: FlatNode<ResolvedNavigationNode>[];
    nodeIssues: NavigationNodeIssues;
    /** Watch ids of the nodes the build generated. */
    generatedWatchIds: string[];
    // Stored JSON of `NavigationTargetTitles`; only the build status parses it.
    targetTitles: string;
    builtAt: string;
}

export interface NavigationMenuBuildValues {
    menuId: string;
    groupId: string;
    slug: string;
    language?: string | null;
    fingerprint: string;
    resolvedNodes?: string | null;
    nodeIssues: string;
    generatedWatchIds?: string[] | null;
    targetTitles?: string | null;
    builtAt: string;
}
