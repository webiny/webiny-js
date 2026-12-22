export interface TreeNode<T> {
    id: string;
    children: T[];
}

export type FlatNode<T> = Omit<T, "children"> & { parentId: string | null };

interface ParentedNode<T> {
    node: T;
    parentId: string | null;
}

/** A tree as a list of nodes naming their parents. Depth first; siblings keep their order. */
export class FlatNodes {
    static flatten<T extends TreeNode<T>>(tree: T[]): FlatNode<T>[] {
        const nodes: FlatNode<T>[] = [];
        // A stack, not recursion: the next node is the last one, so siblings go in reversed.
        const pending: ParentedNode<T>[] = tree.map(node => ({ node, parentId: null })).reverse();
        let next = pending.pop();
        while (next) {
            const { children, ...own } = next.node;
            nodes.push({ ...own, parentId: next.parentId });
            for (let index = children.length - 1; index >= 0; index--) {
                pending.push({ node: children[index], parentId: next.node.id });
            }
            next = pending.pop();
        }
        return nodes;
    }

    /** Throws on a duplicate id, an unknown parent or a circular parent. */
    static toTree<T extends TreeNode<T>>(nodes: FlatNode<T>[]): T[] {
        const byId = new Map<string, ParentedNode<T>>();
        for (const flat of nodes) {
            const { parentId, ...own } = flat;
            const children: T[] = [];
            // TypeScript cannot tell that a generic `T` without `children`, plus them, is `T` again.
            const node = { ...own, children } as unknown as T;
            if (byId.has(node.id)) {
                throw new Error(`Duplicate node id "${node.id}".`);
            }
            byId.set(node.id, { node, parentId });
        }

        const tree: T[] = [];
        for (const { node, parentId } of byId.values()) {
            if (parentId === null) {
                tree.push(node);
                continue;
            }
            const parent = byId.get(parentId);
            if (!parent) {
                throw new Error(`Node "${node.id}" has an unknown parent "${parentId}".`);
            }
            parent.node.children.push(node);
        }

        // Nodes on a circle have parents, but no path from the top leads to them.
        const reachable = [...tree];
        for (const node of reachable) {
            for (const child of node.children) {
                reachable.push(child);
            }
        }
        if (reachable.length < nodes.length) {
            throw new Error("The nodes have a circular parent.");
        }
        return tree;
    }
}
