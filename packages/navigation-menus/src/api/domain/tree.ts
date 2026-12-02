import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";

export type NodeVisitor = (
    node: NavigationMenuNode,
    depth: number,
    parent: NavigationMenuNode | null
) => void;

export const walkNodes = (tree: NavigationMenuNode[], visit: NodeVisitor): void => {
    const walk = (
        nodes: NavigationMenuNode[],
        depth: number,
        parent: NavigationMenuNode | null
    ) => {
        for (const node of nodes) {
            visit(node, depth, parent);
            walk(node.children, depth + 1, node);
        }
    };
    walk(tree, 1, null);
};

export const flattenNodes = (tree: NavigationMenuNode[]): NavigationMenuNode[] => {
    const result: NavigationMenuNode[] = [];
    walkNodes(tree, node => {
        result.push(node);
    });
    return result;
};

export const findNode = (
    tree: NavigationMenuNode[],
    id: string
): NavigationMenuNode | undefined => {
    return flattenNodes(tree).find(node => node.id === id);
};

const isPlainObject = (value: unknown): value is Record<string, unknown> => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

export const deepEqual = (a: unknown, b: unknown): boolean => {
    if (a === b) {
        return true;
    }
    if (Array.isArray(a) || Array.isArray(b)) {
        if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
            return false;
        }
        return a.every((item, index) => deepEqual(item, b[index]));
    }
    if (isPlainObject(a) && isPlainObject(b)) {
        const keysA = Object.keys(a).filter(key => a[key] !== undefined);
        const keysB = Object.keys(b).filter(key => b[key] !== undefined);
        if (keysA.length !== keysB.length) {
            return false;
        }
        return keysA.every(key => key in b && deepEqual(a[key], b[key]));
    }
    return false;
};

export const changedNodeIds = (
    before: NavigationMenuNode[],
    after: NavigationMenuNode[]
): string[] => {
    const previous = new Map<string, NavigationMenuNode>();
    for (const node of flattenNodes(before)) {
        previous.set(node.id, node);
    }
    const changed: string[] = [];
    for (const node of flattenNodes(after)) {
        const old = previous.get(node.id);
        if (!old || old.type !== node.type || !deepEqual(old.data, node.data)) {
            changed.push(node.id);
        }
    }
    return changed;
};
