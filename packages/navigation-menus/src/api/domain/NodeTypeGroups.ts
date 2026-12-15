import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationNodeExpansion } from "~/api/contracts/index.js";
import type { NavigationNodeResolution } from "~/api/contracts/index.js";
import type { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationNodeTypeContext } from "~/api/contracts/index.js";

export interface NodesOfType {
    nodeType: NavigationNodeType.Interface;
    nodes: NavigationMenuNode[];
}

/** Menu nodes grouped by node type, so each type resolves and expands its nodes in one call. */
export class NodeTypeGroups {
    private readonly groups = new Map<string, NodesOfType>();

    private constructor() {}

    static create(): NodeTypeGroups {
        return new NodeTypeGroups();
    }

    add(nodeType: NavigationNodeType.Interface, node: NavigationMenuNode): void {
        const group = this.groups.get(node.type) ?? { nodeType, nodes: [] };
        group.nodes.push(node);
        this.groups.set(node.type, group);
    }

    /** All grouped nodes, group by group. */
    nodes(): NavigationMenuNode[] {
        const groups = Array.from(this.groups.values());
        return groups.flatMap(group => group.nodes);
    }

    /** One `resolve` call per type; the resolutions by node id. */
    async resolve(
        context: NavigationNodeTypeContext
    ): Promise<Map<string, NavigationNodeResolution>> {
        const groups = Array.from(this.groups.values());
        const pending = groups.map(({ nodeType, nodes }) => nodeType.resolve(nodes, context));
        const resolved = await Promise.all(pending);
        const entries = resolved
            .flat()
            .map((resolution): [string, NavigationNodeResolution] => [
                resolution.nodeId,
                resolution
            ]);
        return new Map(entries);
    }

    /** One `expand` call per expanding type; the expansions by node id. */
    async expand(
        context: NavigationNodeTypeContext
    ): Promise<Map<string, NavigationNodeExpansion>> {
        const groups = Array.from(this.groups.values());
        const pending = groups.map(async ({ nodeType, nodes }) => {
            if (nodeType.expands && nodeType.expand) {
                return nodeType.expand(nodes, context);
            }
            return [];
        });
        const expanded = await Promise.all(pending);
        const entries = expanded
            .flat()
            .map((expansion): [string, NavigationNodeExpansion] => [expansion.nodeId, expansion]);
        return new Map(entries);
    }
}
