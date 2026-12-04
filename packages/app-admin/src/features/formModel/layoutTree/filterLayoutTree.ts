import type { ILayoutTreeNode } from "./buildLayoutTree.js";

/**
 * Keeps the nodes whose label contains `query` (case-insensitive), plus the containers above
 * them, so a match is still shown where it sits in the form. A container that matches keeps its
 * whole subtree. An empty query returns the tree unchanged.
 */
export const filterLayoutTree = (nodes: ILayoutTreeNode[], query: string): ILayoutTreeNode[] => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
        return nodes;
    }
    return filterNodes(nodes, needle);
};

const filterNodes = (nodes: ILayoutTreeNode[], needle: string): ILayoutTreeNode[] => {
    const result: ILayoutTreeNode[] = [];

    for (const node of nodes) {
        if (node.label.toLowerCase().includes(needle)) {
            result.push(node);
            continue;
        }

        const children = filterNodes(node.children, needle);
        if (children.length > 0) {
            result.push({ ...node, children });
        }
    }

    return result;
};
