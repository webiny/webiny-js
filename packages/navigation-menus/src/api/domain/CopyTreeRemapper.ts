import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { CopyTreeChange } from "./CopyTreeChange.js";
import type { MappedNodeData } from "./MappedNodeData.js";
import { CopyTargetTitle } from "./CopyTargetTitle.js";
import { MenuTree } from "./MenuTree.js";
import { MenuValue } from "./MenuValue.js";

export interface CopyTreeRemapperInput {
    copyTree: NavigationMenuNode[];
    /** Through `MenuTree.toSourceTree` here. */
    sourceTree: NavigationMenuNode[];
    /** Copy node ids whose target is dead. */
    deadNodeIds: string[];
}

/** Re-targets copy nodes with a missing translation or a dead target from their source nodes. */
export class CopyTreeRemapper {
    /** Source nodes to map: linked to a candidate copy node whose source node still exists. */
    static candidates(input: CopyTreeRemapperInput): NavigationMenuNode[] {
        const dead = new Set(input.deadNodeIds);
        const sourceNodes = CopyTreeRemapper.liveSourceNodes(input);
        const liveList = sourceNodes.map(node => node.id);
        const live = new Set(liveList);
        const linked = new Set<string>();
        for (const node of MenuTree.flatten(input.copyTree)) {
            if (node.sourceNodeId !== undefined && CopyTreeRemapper.isCandidate(node, dead, live)) {
                linked.add(node.sourceNodeId);
            }
        }
        return sourceNodes.filter(node => linked.has(node.id));
    }

    /** Re-targets candidate copy nodes from `mapped` (source node id → node); `null` or absent keeps a node. */
    static remap(input: CopyTreeRemapperInput, mapped: MappedNodeData): CopyTreeChange {
        const dead = new Set(input.deadNodeIds);
        const sourceNodes = CopyTreeRemapper.liveSourceNodes(input);
        const sourceEntries = sourceNodes.map((node): [string, NavigationMenuNode] => [
            node.id,
            node
        ]);
        const sources = new Map(sourceEntries);
        const live = new Set(sources.keys());
        const remap = (nodes: NavigationMenuNode[]): NavigationMenuNode[] =>
            nodes.map(node => {
                const children = remap(node.children);
                if (
                    node.sourceNodeId === undefined ||
                    !CopyTreeRemapper.isCandidate(node, dead, live)
                ) {
                    return { ...node, children };
                }
                const sourceNode = sources.get(node.sourceNodeId);
                const mappedNode = mapped.get(node.sourceNodeId);
                if (!sourceNode || !mappedNode) {
                    return { ...node, children };
                }
                const {
                    missingTranslation: _missingTranslation,
                    targetTitle: _targetTitle,
                    ...rest
                } = node;
                const remapped: NavigationMenuNode = { ...rest, children };
                const targetTitle = CopyTargetTitle.of(sourceNode, mappedNode);
                if (targetTitle !== undefined) {
                    remapped.targetTitle = targetTitle;
                }
                if (!MenuValue.equals(mappedNode.data, node.data)) {
                    remapped.data = mappedNode.data;
                    remapped.changedBySync = true;
                }
                return remapped;
            });

        const tree = remap(input.copyTree);
        const after = MenuTree.withoutTargetTitles(tree);
        const before = MenuTree.withoutTargetTitles(input.copyTree);
        return { tree, changed: !MenuValue.equals(after, before) };
    }

    /** A non-tombstoned copy node linked to a live source node, with a missing translation or a dead target. */
    private static isCandidate(
        node: NavigationMenuNode,
        dead: Set<string>,
        live: Set<string>
    ): boolean {
        return (
            !node.excludedFromSync &&
            node.sourceNodeId !== undefined &&
            live.has(node.sourceNodeId) &&
            (Boolean(node.missingTranslation) || dead.has(node.id))
        );
    }

    private static liveSourceNodes(input: CopyTreeRemapperInput): NavigationMenuNode[] {
        const sourceTree = MenuTree.toSourceTree(input.sourceTree);
        return MenuTree.flatten(sourceTree);
    }
}
