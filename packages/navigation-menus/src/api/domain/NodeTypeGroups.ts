import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationNodeExpansion } from "~/api/contracts/index.js";
import type { NavigationNodeResolution } from "~/api/contracts/index.js";
import type { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationNodeTypeContext } from "~/api/contracts/index.js";
import type { NavigationTargetTitle } from "~/api/domain/resolvedMenu.js";
import type { NavigationTargetTitles } from "~/api/domain/resolvedMenu.js";

export interface NodesOfType {
    nodeType: NavigationNodeType.Interface;
    nodes: NavigationMenuNode[];
    titleOnly: NavigationMenuNode[];
}

export class NodeTypeGroups {
    private readonly groups = new Map<string, NodesOfType>();

    private constructor() {}

    static create(): NodeTypeGroups {
        return new NodeTypeGroups();
    }

    add(nodeType: NavigationNodeType.Interface, node: NavigationMenuNode): void {
        this.groupOf(nodeType, node.type).nodes.push(node);
    }

    addForTitle(nodeType: NavigationNodeType.Interface, node: NavigationMenuNode): void {
        this.groupOf(nodeType, node.type).titleOnly.push(node);
    }

    nodes(): NavigationMenuNode[] {
        const groups = Array.from(this.groups.values());
        return groups.flatMap(group => [...group.nodes, ...group.titleOnly]);
    }

    async resolve(
        context: NavigationNodeTypeContext
    ): Promise<Map<string, NavigationNodeResolution>> {
        const groups = Array.from(this.groups.values());
        const pending = groups.map(({ nodeType, nodes, titleOnly }) => {
            const all = [...nodes, ...titleOnly];
            return nodeType.resolve(all, context);
        });
        const resolved = await Promise.all(pending);
        const entries = resolved
            .flat()
            .map((resolution): [string, NavigationNodeResolution] => [
                resolution.nodeId,
                resolution
            ]);
        return new Map(entries);
    }

    targetTitles(resolutions: Map<string, NavigationNodeResolution>): NavigationTargetTitles {
        const entries: [string, NavigationTargetTitle][] = [];
        for (const node of this.nodes()) {
            const title = resolutions.get(node.id)?.title;
            if (title) {
                entries.push([node.id, { type: node.type, data: node.data, title }]);
            }
        }
        return Object.fromEntries(entries);
    }

    async expand(
        context: NavigationNodeTypeContext
    ): Promise<Map<string, NavigationNodeExpansion>> {
        const groups = Array.from(this.groups.values());
        const pending = groups.map(async ({ nodeType, nodes }) => {
            if (nodes.length > 0 && nodeType.expands && nodeType.expand) {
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

    private groupOf(nodeType: NavigationNodeType.Interface, type: string): NodesOfType {
        const existing = this.groups.get(type);
        if (existing) {
            return existing;
        }
        const group: NodesOfType = { nodeType, nodes: [], titleOnly: [] };
        this.groups.set(type, group);
        return group;
    }
}
