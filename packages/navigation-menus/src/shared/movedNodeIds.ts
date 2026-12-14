export interface MovableNode {
    id: string;
    excludedFromSync?: boolean;
    children: MovableNode[];
}

type NodeVisitor = (node: MovableNode, parent: MovableNode | null) => void;

const walkNodes = (tree: MovableNode[], visit: NodeVisitor): void => {
    const walk = (nodes: MovableNode[], parent: MovableNode | null) => {
        for (const node of nodes) {
            visit(node, parent);
            walk(node.children, node);
        }
    };
    walk(tree, null);
};

const ROOT = "";

const longestCommonSubsequence = (a: string[], b: string[]): Set<string> => {
    const lengths: number[][] = Array.from({ length: a.length + 1 }, () =>
        new Array<number>(b.length + 1).fill(0)
    );
    for (let i = a.length - 1; i >= 0; i--) {
        for (let j = b.length - 1; j >= 0; j--) {
            if (a[i] === b[j]) {
                lengths[i][j] = lengths[i + 1][j + 1] + 1;
            } else {
                lengths[i][j] = Math.max(lengths[i + 1][j], lengths[i][j + 1]);
            }
        }
    }
    const result = new Set<string>();
    let i = 0;
    let j = 0;
    while (i < a.length && j < b.length) {
        if (a[i] === b[j]) {
            result.add(a[i]);
            i++;
            j++;
        } else if (lengths[i + 1][j] >= lengths[i][j + 1]) {
            // Ties pick one LCS, so in a swap of two siblings only one of them counts as moved.
            i++;
        } else {
            j++;
        }
    }
    return result;
};

const indexParents = (tree: MovableNode[]): Map<string, string | null> => {
    const parents = new Map<string, string | null>();
    walkNodes(tree, (node, parent) => {
        parents.set(node.id, parent ? parent.id : null);
    });
    return parents;
};

const collectSiblings = (tree: MovableNode[]): Map<string, string[]> => {
    const siblings = new Map<string, string[]>();
    walkNodes(tree, (node, parent) => {
        const key = parent ? parent.id : ROOT;
        const list = siblings.get(key) ?? [];
        list.push(node.id);
        siblings.set(key, list);
    });
    return siblings;
};

/**
 * Ids of nodes that moved between two trees: the parent changed, or the node is outside the longest
 * common subsequence of the ids found under the same parent in both trees (new nodes and previous
 * tombstones ignored).
 */
export const movedNodeIds = (tree: MovableNode[], previousTree: MovableNode[]): Set<string> => {
    const moved = new Set<string>();
    const parents = indexParents(tree);
    const previousParents = indexParents(previousTree);
    const tombstoneIds = new Set<string>();
    walkNodes(previousTree, node => {
        if (node.excludedFromSync) {
            tombstoneIds.add(node.id);
        }
    });

    const sameParent = (id: string): boolean =>
        previousParents.has(id) &&
        !tombstoneIds.has(id) &&
        parents.has(id) &&
        previousParents.get(id) === parents.get(id);

    for (const [id, parentId] of parents) {
        if (previousParents.has(id) && previousParents.get(id) !== parentId) {
            moved.add(id);
        }
    }
    const before = collectSiblings(previousTree);
    for (const [key, ids] of collectSiblings(tree)) {
        const current = ids.filter(sameParent);
        const earlier = (before.get(key) ?? []).filter(sameParent);
        const kept = longestCommonSubsequence(earlier, current);
        for (const id of current) {
            if (!kept.has(id)) {
                moved.add(id);
            }
        }
    }
    return moved;
};
