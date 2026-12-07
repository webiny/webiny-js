import type { ResolvedNavigationNode } from "./resolvedMenu.js";

export interface FlatMenuNode extends Omit<ResolvedNavigationNode, "children"> {
    parentId: string | null;
}

/**
 * Nests a flat node list (parents before children) into a tree without `parentId`.
 * Same rules as the SDK's `nest`: the first node with a repeated id wins, a node whose
 * parent is missing becomes a root, and the order is the order of the flat list.
 */
export const nestMenuNodes = (flat: FlatMenuNode[]): ResolvedNavigationNode[] => {
    const byId = new Map<string, ResolvedNavigationNode>();
    const parentIds = new Map<string, string | null>();
    for (const { parentId, ...rest } of flat) {
        if (byId.has(rest.id)) {
            continue;
        }
        byId.set(rest.id, { ...rest, children: [] });
        parentIds.set(rest.id, parentId);
    }
    const roots: ResolvedNavigationNode[] = [];
    for (const [id, node] of byId) {
        const parentId = parentIds.get(id) ?? null;
        const parent = parentId === null ? undefined : byId.get(parentId);
        (parent ? parent.children : roots).push(node);
    }
    return roots;
};
