import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import type { CopyTreeChange } from "./syncCopyTree.js";
import { toSourceTree } from "./sourceTree.js";
import { deepEqual } from "./tree.js";
import { flattenNodes } from "./tree.js";

export interface RemapCopyTreeInput {
    copyTree: NavigationMenuNode[];
    /** Through `toSourceTree` here. */
    sourceTree: NavigationMenuNode[];
    /** Copy node ids whose target is dead. */
    deadNodeIds: string[];
}

/** A non-tombstoned copy node linked to a live source node, with a missing translation or a dead target. */
const isCandidate = (node: NavigationMenuNode, dead: Set<string>, live: Set<string>): boolean =>
    !node.excludedFromSync &&
    node.sourceNodeId !== undefined &&
    live.has(node.sourceNodeId) &&
    (Boolean(node.missingTranslation) || dead.has(node.id));

const liveSourceNodes = (input: RemapCopyTreeInput): NavigationMenuNode[] => {
    const sourceTree = toSourceTree(input.sourceTree);
    return flattenNodes(sourceTree);
};

/** Source nodes to map: linked to a candidate copy node whose source node still exists. */
export const remapCandidates = (input: RemapCopyTreeInput): NavigationMenuNode[] => {
    const dead = new Set(input.deadNodeIds);
    const sourceNodes = liveSourceNodes(input);
    const live = new Set(sourceNodes.map(node => node.id));
    const linked = new Set<string>();
    for (const node of flattenNodes(input.copyTree)) {
        if (node.sourceNodeId !== undefined && isCandidate(node, dead, live)) {
            linked.add(node.sourceNodeId);
        }
    }
    return sourceNodes.filter(node => linked.has(node.id));
};

/** Re-targets candidate copy nodes from `mapped` (source node id → data); `null` or absent keeps a node. */
export const remapCopyTree = (
    input: RemapCopyTreeInput,
    mapped: MappedNodeData
): CopyTreeChange => {
    const dead = new Set(input.deadNodeIds);
    const sourceNodes = liveSourceNodes(input);
    const live = new Set(sourceNodes.map(node => node.id));
    const remap = (nodes: NavigationMenuNode[]): NavigationMenuNode[] =>
        nodes.map(node => {
            const children = remap(node.children);
            if (node.sourceNodeId === undefined || !isCandidate(node, dead, live)) {
                return { ...node, children };
            }
            const data = mapped.get(node.sourceNodeId);
            if (!data) {
                return { ...node, children };
            }
            const { missingTranslation: _missingTranslation, ...rest } = node;
            if (deepEqual(data, node.data)) {
                return { ...rest, children };
            }
            return { ...rest, data, children, changedBySync: true };
        });

    const tree = remap(input.copyTree);
    return { tree, changed: !deepEqual(tree, input.copyTree) };
};
