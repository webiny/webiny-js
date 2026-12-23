import type { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationNodeExpansion } from "~/api/contracts/index.js";
import type { NavigationNodeResolution } from "~/api/contracts/index.js";
import type { NavigationResolvedSettings } from "~/api/contracts/index.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { SettingsCascade } from "~/api/features/SettingsCascade/abstractions.js";
import { NodeUrl } from "~/api/domain/NodeUrl.js";
import type { ResolvedNodeUrl } from "~/api/domain/NodeUrl.js";
import { GeneratedNodes } from "~/api/domain/GeneratedNodes.js";
import { NodeSettings } from "~/api/domain/NodeSettings.js";
import { NodeTypeGroups } from "~/api/domain/NodeTypeGroups.js";
import type { NavigationNodeIssue } from "~/api/domain/resolvedMenu.js";
import type { ResolvedNavigationNode } from "~/api/domain/resolvedMenu.js";
import { MenuBuilder as BuilderAbstraction } from "./abstractions.js";

/** A kept node with its registered type and its kept children. */
interface CollectedNode {
    node: NavigationMenuNode;
    nodeType: NavigationNodeType.Interface;
    children: CollectedNode[];
}

interface BuildState {
    resolutions: Map<string, NavigationNodeResolution>;
    expansions: Map<string, NavigationNodeExpansion>;
    nodeSettings: NodeSettings;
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
        const { menu, settings, reads } = input;
        const nodeIssues = new Map<string, NavigationNodeIssue[]>();

        const groups = NodeTypeGroups.create();
        // Hidden subtrees give no output; the editor still shows their targets' titles.
        const collectForTitle = (nodes: NavigationMenuNode[]): void => {
            for (const node of nodes) {
                if (node.excludedFromSync) {
                    continue;
                }
                const nodeType = this.nodeTypes.get(node.type);
                if (!nodeType) {
                    continue;
                }
                groups.addForTitle(nodeType, node);
                collectForTitle(node.children);
            }
        };
        const collect = (nodes: NavigationMenuNode[]): CollectedNode[] => {
            const kept: CollectedNode[] = [];
            for (const node of nodes) {
                if (node.excludedFromSync) {
                    continue;
                }
                if (node.hidden) {
                    collectForTitle([node]);
                    continue;
                }
                const nodeType = this.nodeTypes.get(node.type);
                if (!nodeType) {
                    MenuBuilderImpl.addIssue(nodeIssues, node.id, { code: "unknownType" });
                    continue;
                }
                groups.add(nodeType, node);
                kept.push({ node, nodeType, children: collect(node.children) });
            }
            return kept;
        };
        const tree = collect(menu.tree);

        const menuSettings = this.cascade.forMenu({
            settings,
            menuSettings: menu.settings,
            language: menu.language
        });
        const groupedNodes = groups.nodes();
        const nodeSettings = NodeSettings.resolve(this.cascade, menuSettings, groupedNodes);
        const context = nodeSettings.context(menu.language, reads);

        const [resolutions, expansions] = await Promise.all([
            groups.resolve(context),
            groups.expand(context)
        ]);

        const state: BuildState = {
            resolutions,
            expansions,
            nodeSettings,
            nodeIssues,
            generatedWatchIds: new Set()
        };

        const targetTitles = groups.targetTitles(resolutions);

        return {
            targetTitles,
            nodes: this.buildNodes(tree, state),
            nodeIssues: Object.fromEntries(nodeIssues),
            generatedWatchIds: Array.from(state.generatedWatchIds)
        };
    }

    private buildNodes(nodes: CollectedNode[], state: BuildState): ResolvedNavigationNode[] {
        return nodes.flatMap(collected => this.buildNode(collected, state));
    }

    private buildNode(collected: CollectedNode, state: BuildState): ResolvedNavigationNode[] {
        const { node, nodeType } = collected;
        const resolution = state.resolutions.get(node.id);
        if (!resolution?.live) {
            MenuBuilderImpl.addIssue(state.nodeIssues, node.id, { code: "notLive" });
            return [];
        }
        const settings = state.nodeSettings.get(node.id);
        const children = this.buildNodes(collected.children, state);

        if (nodeType.expands) {
            const generated = MenuBuilderImpl.buildGenerated(node, settings, state);
            const all = [...children, ...generated];
            if (node.expandPlacement === "inline") {
                return all;
            }
            if (all.length === 0) {
                return [];
            }
            return [MenuBuilderImpl.toResolved(node, resolution, null, all)];
        }

        if (nodeType.linkless) {
            if (children.length === 0) {
                return [];
            }
            return [MenuBuilderImpl.toResolved(node, resolution, null, children)];
        }

        const url = NodeUrl.resolve(resolution.url, settings);
        if (!url) {
            MenuBuilderImpl.addIssue(state.nodeIssues, node.id, { code: "urlNotBuilt" });
            if (children.length === 0) {
                return [];
            }
            return [MenuBuilderImpl.toResolved(node, resolution, null, children)];
        }
        return [MenuBuilderImpl.toResolved(node, resolution, url, children)];
    }

    private static buildGenerated(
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
            MenuBuilderImpl.addIssue(state.nodeIssues, node.id, issue);
            return [];
        }
        const result: ResolvedNavigationNode[] = [];
        let notBuilt = 0;
        for (const generated of GeneratedNodes.unique(expansion.nodes)) {
            for (const watchId of generated.watchIds) {
                state.generatedWatchIds.add(watchId);
            }
            const url = NodeUrl.resolve(generated.url, settings);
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
            MenuBuilderImpl.addIssue(state.nodeIssues, node.id, {
                code: "generatedUrlNotBuilt",
                count: notBuilt
            });
        }
        return result;
    }

    private static toResolved(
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

    private static addIssue(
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
