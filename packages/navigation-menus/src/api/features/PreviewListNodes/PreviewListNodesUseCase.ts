import { Result } from "@webiny/feature/api";
import type { INavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import type { NavigationNodeExpansion } from "~/api/contracts/index.js";
import type { NavigationNodeTypeContext } from "~/api/contracts/index.js";
import type { NavigationResolvedSettings } from "~/api/contracts/index.js";
import { NavigationMenuPermissions } from "~/api/features/NavigationMenuPermissions/abstractions.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions.js";
import { GetNavigationSettingsRepository } from "~/api/features/GetNavigationSettings/abstractions.js";
import { MenuTreeValidator } from "~/api/features/MenuTreeValidator/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { SettingsCascade } from "~/api/features/SettingsCascade/abstractions.js";
import { resolveNodeUrl } from "~/api/domain/nodeUrl.js";
import { uniqueGeneratedNodes } from "~/api/domain/uniqueGeneratedNodes.js";
import type { NavigationSettingsValues } from "~/api/domain/settings.js";
import { NavigationMenuNotAuthorizedError } from "~/api/domain/errors.js";
import { NavigationMenuPersistenceError } from "~/api/domain/errors.js";
import { NavigationMenuValidationError } from "~/api/domain/errors.js";
import type { NavigationMenuValidationIssue } from "~/api/domain/errors.js";
import { PreviewListNodesInputSchema } from "./schema.js";
import { PreviewListNodesUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { ListNodePreview } from "./abstractions.js";
import type { ListPreviewNode } from "./abstractions.js";

interface NodesOfType {
    nodeType: INavigationNodeType;
    nodes: NavigationMenuNode[];
}

class PreviewListNodesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly permissions: NavigationMenuPermissions.Interface,
        private readonly getMenu: GetMenuUseCase.Interface,
        private readonly settingsRepository: GetNavigationSettingsRepository.Interface,
        private readonly validator: MenuTreeValidator.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly cascade: SettingsCascade.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        // `expand` reads without authorization, so only users who can edit menus reach it.
        if (!(await this.permissions.canEdit("menu"))) {
            return Result.fail(new NavigationMenuNotAuthorizedError());
        }

        const parsed = PreviewListNodesInputSchema.safeParse(input);
        if (!parsed.success) {
            return Result.fail(new NavigationMenuValidationError(parsed.error));
        }
        // Children are cleared once: validation, grouping and `expand` all see the same nodes.
        const parsedNodes = parsed.data.nodes as NavigationMenuNode[];
        const nodes = parsedNodes.map((node): NavigationMenuNode => ({ ...node, children: [] }));

        let language = parsed.data.language ?? undefined;
        let menuSettings: NavigationSettingsValues = {};
        if (parsed.data.menuId) {
            const menuResult = await this.getMenu.execute({ menuId: parsed.data.menuId });
            if (menuResult.isFail()) {
                return Result.fail(menuResult.error);
            }
            language = menuResult.value.menu.language;
            menuSettings = menuResult.value.menu.settings;
        }

        const validatorIssues = await this.validator.execute({ tree: nodes, mode: "editor" });
        // A node without a valid shape cannot be read or reported per node, so the whole request is invalid.
        const hasUnreportableIssue = validatorIssues.some(
            issue => issue.nodeId === undefined || issue.code === "invalidShape"
        );
        if (hasUnreportableIssue) {
            return Result.fail(new NavigationMenuValidationError(validatorIssues));
        }
        const issuesByNode = new Map<string, NavigationMenuValidationIssue[]>();
        for (const issue of validatorIssues) {
            const nodeId = issue.nodeId as string;
            issuesByNode.set(nodeId, [...(issuesByNode.get(nodeId) ?? []), issue]);
        }

        const byType = new Map<string, NodesOfType>();
        for (const node of nodes) {
            const issues = issuesByNode.get(node.id) ?? [];
            // The build never expands a tombstone, and the validator does not check its data.
            if (node.excludedFromSync) {
                issues.push({
                    path: "excludedFromSync",
                    nodeId: node.id,
                    code: "excludedFromSync",
                    message: "A node excluded from sync is not built."
                });
                issuesByNode.set(node.id, issues);
                continue;
            }
            const nodeType = this.nodeTypes.get(node.type);
            if (!nodeType) {
                issues.push({
                    path: "type",
                    nodeId: node.id,
                    code: "unknownType",
                    message: `Node type "${node.type}" is not registered.`
                });
            } else if (!nodeType.expands || !nodeType.expand) {
                issues.push({
                    path: "type",
                    nodeId: node.id,
                    code: "notAList",
                    message: `Nodes of type "${node.type}" do not generate a list.`
                });
            }
            issuesByNode.set(node.id, issues);
            if (!nodeType || issues.length > 0) {
                continue;
            }
            const group = byType.get(node.type) ?? { nodeType, nodes: [] };
            group.nodes.push(node);
            byType.set(node.type, group);
        }

        const settingsResult = await this.settingsRepository.execute();
        if (settingsResult.isFail()) {
            return Result.fail(settingsResult.error);
        }

        // The same cascade as `MenuBuilder`: menu, language and global levels, then node overrides.
        const resolvedMenuSettings = this.cascade.forMenu({
            settings: settingsResult.value,
            menuSettings,
            language
        });
        const nodeSettings = new Map<string, NavigationResolvedSettings>();
        for (const { nodes: typeNodes } of byType.values()) {
            for (const node of typeNodes) {
                nodeSettings.set(node.id, this.cascade.forNode(resolvedMenuSettings, node));
            }
        }
        const context: NavigationNodeTypeContext = {
            language,
            settings: nodeId => nodeSettings.get(nodeId) ?? resolvedMenuSettings
        };

        let expanded: NavigationNodeExpansion[][];
        try {
            const pending = Array.from(byType.values()).map(({ nodeType, nodes: typeNodes }) =>
                nodeType.expand!(typeNodes, context)
            );
            expanded = await Promise.all(pending);
        } catch (error) {
            return Result.fail(NavigationMenuPersistenceError.from(error));
        }
        const expansions = new Map(expanded.flat().map(expansion => [expansion.nodeId, expansion]));

        const previews: ListNodePreview[] = nodes.map(node => {
            const issues = issuesByNode.get(node.id) ?? [];
            const expansion = issues.length === 0 ? expansions.get(node.id) : undefined;
            if (!expansion) {
                return { nodeId: node.id, nodes: [], totalCount: null, queryError: null, issues };
            }
            if (expansion.error) {
                return {
                    nodeId: node.id,
                    nodes: [],
                    totalCount: null,
                    queryError: expansion.error,
                    issues
                };
            }
            const settings = nodeSettings.get(node.id) ?? resolvedMenuSettings;
            const generatedNodes: ListPreviewNode[] = uniqueGeneratedNodes(expansion.nodes).map(
                generated => {
                    const title = String(generated.title ?? "");
                    if (!generated.url?.trim()) {
                        return {
                            key: generated.key,
                            title,
                            url: null,
                            path: null,
                            reason: "noUrl"
                        };
                    }
                    const url = resolveNodeUrl(generated.url, settings);
                    if (!url) {
                        return {
                            key: generated.key,
                            title,
                            url: null,
                            path: null,
                            reason: "unsafeUrl"
                        };
                    }
                    return {
                        key: generated.key,
                        title,
                        url: url.url,
                        path: url.path,
                        reason: null
                    };
                }
            );
            return {
                nodeId: node.id,
                nodes: generatedNodes,
                totalCount: expansion.totalCount ?? null,
                queryError: null,
                issues
            };
        });

        return Result.ok(previews);
    }
}

export const PreviewListNodesUseCase = UseCaseAbstraction.createImplementation({
    implementation: PreviewListNodesUseCaseImpl,
    dependencies: [
        NavigationMenuPermissions,
        GetMenuUseCase,
        GetNavigationSettingsRepository,
        MenuTreeValidator,
        NodeTypeRegistry,
        SettingsCascade
    ]
});
