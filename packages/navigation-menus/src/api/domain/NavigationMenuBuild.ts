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
    resolvedTree: ResolvedNavigationNode[];
    nodeIssues: NavigationNodeIssues;
    builtAt: string;
}

export interface NavigationMenuBuildValues {
    menuId: string;
    groupId: string;
    slug: string;
    language?: string | null;
    fingerprint: string;
    resolvedTree: string;
    nodeIssues: string;
    builtAt: string;
}
