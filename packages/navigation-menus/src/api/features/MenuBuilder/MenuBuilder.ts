import type { INavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationNodeExpansion } from "~/api/contracts/index.js";
import type { NavigationNodeResolution } from "~/api/contracts/index.js";
import type { NavigationNodeTypeContext } from "~/api/contracts/index.js";
import type { NavigationResolvedSettings } from "~/api/contracts/index.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { SettingsCascade } from "~/api/features/SettingsCascade/abstractions.js";
import { resolveNodeUrl } from "~/api/domain/nodeUrl.js";
import type { ResolvedNodeUrl } from "~/api/domain/nodeUrl.js";
import { uniqueGeneratedNodes } from "~/api/domain/uniqueGeneratedNodes.js";
import type { NavigationNodeIssue } from "~/api/domain/resolvedMenu.js";
import type { ResolvedNavigationNode } from "~/api/domain/resolvedMenu.js";
import { MenuBuilder as BuilderAbstraction } from "./abstractions.js";

interface NodesOfType {
    nodeType: INavigationNodeType;
    nodes: NavigationMenuNode[];
}

interface BuildState {
    resolutions: Map<string, NavigationNodeResolution>;
    expansions: Map<string, NavigationNodeExpansion>;
    nodeSettings: Map<string, NavigationResolvedSettings>;
    /** A map, so a node id never reaches an object prototype. */
    nodeIssues: Map<string, NavigationNodeIssue[]>;
    generatedWatchIds: Set<string>;
}

class MenuBuilderImpl implements BuilderAbstraction.Interface {
    public constructor(
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly cascade: SettingsCascade.Interface
    ) {}

    public async execute(input: BuilderAbstraction.Input): Promise<BuilderAbstraction.Output> {
        const { menu, settings } = input;
        const nodeIssues = new Map<string, NavigationNodeIssue[]>();

        const byType = new Map<string, NodesOfType>();
        const collect = (nodes: NavigationMenuNode[]): NavigationMenuNode[] => {
            const kept: NavigationMenuNode[] = [];
            for (const node of nodes) {
                if (node.hidden || node.excludedFromSync) {
                    continue;
                }
                const nodeType = this.nodeTypes.get(node.type);
                if (!nodeType) {
                    this.addIssue(nodeIssues, node.id, { code: "unknownType" });
                    continue;
                }
                const group = byType.get(node.type) ?? { nodeType, nodes: [] };
                group.nodes.push(node);
                byType.set(node.type, group);
                kept.push({ ...node, children: collect(node.children) });
            }
            return kept;
        };
        const tree = collect(menu.tree);

        const menuSettings = this.cascade.forMenu({
            settings,
            menuSettings: menu.settings,
            language: menu.language
        });
        const nodeSettings = new Map<string, NavigationResolvedSettings>();
        for (const { nodes } of byType.values()) {
            for (const node of nodes) {
                nodeSettings.set(node.id, this.cascade.forNode(menuSettings, node));
            }
        }
        const context: NavigationNodeTypeContext = {
            language: menu.language,
            settings: nodeId => nodeSettings.get(nodeId) ?? menuSettings
        };

        const groups = Array.from(byType.values());
        const [resolved, expanded] = await Promise.all([
            Promise.all(groups.map(({ nodeType, nodes }) => nodeType.resolve(nodes, context))),
            Promise.all(
                groups.map(async ({ nodeType, nodes }) => {
                    if (nodeType.expands && nodeType.expand) {
                        return nodeType.expand(nodes, context);
                    }
                    return [];
                })
            )
        ]);

        const state: BuildState = {
            resolutions: new Map(resolved.flat().map(r => [r.nodeId, r])),
            expansions: new Map(expanded.flat().map(e => [e.nodeId, e])),
            nodeSettings,
            nodeIssues,
            generatedWatchIds: new Set()
        };

        return {
            nodes: this.buildNodes(tree, state),
            nodeIssues: Object.fromEntries(nodeIssues),
            generatedWatchIds: Array.from(state.generatedWatchIds)
        };
    }

    private buildNodes(nodes: NavigationMenuNode[], state: BuildState): ResolvedNavigationNode[] {
        return nodes.flatMap(node => this.buildNode(node, state));
    }

    private buildNode(node: NavigationMenuNode, state: BuildState): ResolvedNavigationNode[] {
        const resolution = state.resolutions.get(node.id);
        if (!resolution?.live) {
            this.addIssue(state.nodeIssues, node.id, { code: "notLive" });
            return [];
        }
        const nodeType = this.nodeTypes.get(node.type) as INavigationNodeType;
        const settings = state.nodeSettings.get(node.id) as NavigationResolvedSettings;
        const children = this.buildNodes(node.children, state);

        if (nodeType.expands) {
            const generated = this.buildGenerated(node, settings, state);
            const all = [...children, ...generated];
            if (node.expandPlacement === "inline") {
                return all;
            }
            if (all.length === 0) {
                return [];
            }
            return [this.toResolved(node, resolution, null, all)];
        }

        if (nodeType.linkless) {
            if (children.length === 0) {
                return [];
            }
            return [this.toResolved(node, resolution, null, children)];
        }

        const url = resolveNodeUrl(resolution.url, settings);
        if (!url) {
            this.addIssue(state.nodeIssues, node.id, { code: "urlNotBuilt" });
            if (children.length === 0) {
                return [];
            }
            return [this.toResolved(node, resolution, null, children)];
        }
        return [this.toResolved(node, resolution, url, children)];
    }

    private buildGenerated(
        node: NavigationMenuNode,
        settings: NavigationResolvedSettings,
        state: BuildState
    ): ResolvedNavigationNode[] {
        const expansion = state.expansions.get(node.id);
        if (!expansion) {
            return [];
        }
        if (expansion.error) {
            const issue: NavigationNodeIssue = {
                code: "queryInvalid",
                reason: expansion.error.code,
                field: expansion.error.field
            };
            if (expansion.error.area) {
                issue.area = expansion.error.area;
            }
            this.addIssue(state.nodeIssues, node.id, issue);
            return [];
        }
        const result: ResolvedNavigationNode[] = [];
        let notBuilt = 0;
        for (const generated of uniqueGeneratedNodes(expansion.nodes)) {
            for (const watchId of generated.watchIds) {
                state.generatedWatchIds.add(watchId);
            }
            const url = resolveNodeUrl(generated.url, settings);
            if (!url) {
                notBuilt++;
                continue;
            }
            const built: ResolvedNavigationNode = {
                id: `${node.id}:${generated.key}`,
                type: generated.type,
                title: String(generated.title ?? ""),
                url: url.url,
                path: url.path,
                generated: true,
                extensions: {},
                children: []
            };
            if (node.openIn !== undefined) {
                built.openIn = node.openIn;
            }
            result.push(built);
        }
        if (notBuilt > 0) {
            this.addIssue(state.nodeIssues, node.id, {
                code: "generatedUrlNotBuilt",
                count: notBuilt
            });
        }
        return result;
    }

    private toResolved(
        node: NavigationMenuNode,
        resolution: NavigationNodeResolution,
        url: ResolvedNodeUrl | null,
        children: ResolvedNavigationNode[]
    ): ResolvedNavigationNode {
        const result: ResolvedNavigationNode = {
            id: node.id,
            type: node.type,
            title: node.title?.trim() || resolution.title || "",
            url: url ? url.url : null,
            path: url ? url.path : null,
            generated: false,
            extensions: node.extensions,
            children
        };
        if (node.openIn !== undefined) {
            result.openIn = node.openIn;
        }
        return result;
    }

    private addIssue(
        issues: Map<string, NavigationNodeIssue[]>,
        nodeId: string,
        issue: NavigationNodeIssue
    ) {
        issues.set(nodeId, [...(issues.get(nodeId) ?? []), issue]);
    }
}

export const MenuBuilder = BuilderAbstraction.createImplementation({
    implementation: MenuBuilderImpl,
    dependencies: [NodeTypeRegistry, SettingsCascade]
});
