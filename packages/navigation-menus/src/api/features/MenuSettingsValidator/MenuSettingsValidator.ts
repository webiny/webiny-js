import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { MenuSettingsValidator as ValidatorAbstraction } from "./abstractions.js";
import { SettingsValidator } from "~/api/features/SettingsValidator/abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import type { NavigationMenuValidationIssue } from "~/api/domain/errors.js";
import { SettingsInput } from "~/api/domain/SettingsInput.js";
import type { NavigationSettingsValues } from "~/api/domain/settings.js";
import type { NavigationSettingsWarning } from "~/api/domain/settings.js";
import { MenuTree } from "~/api/domain/MenuTree.js";
import { MenuValue } from "~/api/domain/MenuValue.js";

const MENU_REF = "menu";

interface NodeMapRef {
    nodeId: string;
    /** settingKey -> overrideKey. */
    overrideKeys: Map<string, string>;
}

class MenuSettingsValidatorImpl implements ValidatorAbstraction.Interface {
    public constructor(
        private readonly settingsValidator: SettingsValidator.Interface,
        private readonly nodeTypes: NodeTypeRegistry.Interface
    ) {}

    public async execute(input: ValidatorAbstraction.Input): Promise<ValidatorAbstraction.Output> {
        const issues: NavigationMenuValidationIssue[] = [];
        const warnings: NavigationSettingsWarning[] = [];
        const maps: SettingsValidator.Map[] = [];
        const nodeRefs = new Map<string, NodeMapRef>();

        let settings: NavigationSettingsValues | null | undefined = input.settings;
        if (settings) {
            settings = SettingsInput.withoutNulls(settings);
            maps.push({
                ref: MENU_REF,
                level: "menu",
                values: settings,
                previous: input.previousSettings
            });
        }

        const tree = input.tree ? this.cleanTree(input.tree) : undefined;
        if (tree) {
            const previousNodes = new Map<string, NavigationMenuNode>();
            for (const node of MenuTree.flatten(input.previousTree)) {
                previousNodes.set(node.id, node);
            }
            const changed = MenuTree.changedNodeIds(input.previousTree, tree);
            const changedIds = new Set(changed);

            for (const node of MenuTree.flatten(tree)) {
                const nodeType = this.nodeTypes.get(node.type);
                const overrides = MenuSettingsValidatorImpl.ownOverrides(node);
                if (!nodeType || !overrides) {
                    continue;
                }
                const previousNode = previousNodes.get(node.id);
                const previousOverrides =
                    (previousNode && MenuSettingsValidatorImpl.ownOverrides(previousNode)) ?? {};
                const recheck = changedIds.has(node.id);
                const listed = nodeType.overridableSettings ?? [];
                const values: NavigationSettingsValues = {};
                const previous: NavigationSettingsValues = {};
                const overrideKeys = new Map<string, string>();

                for (const overrideKey of Object.keys(overrides)) {
                    const value = overrides[overrideKey];
                    const hasPrevious = Object.hasOwn(previousOverrides, overrideKey);
                    const setting = listed.find(item => item.overrideKey === overrideKey);
                    if (!setting) {
                        if (
                            !hasPrevious ||
                            !MenuValue.equals(value, previousOverrides[overrideKey])
                        ) {
                            issues.push({
                                path: `nodes.${node.id}.overrides.${overrideKey}`,
                                nodeId: node.id,
                                code: "notOverridable",
                                message: `Node type "${node.type}" does not allow overriding "${overrideKey}".`
                            });
                        }
                        continue;
                    }
                    values[setting.settingKey] = value;
                    overrideKeys.set(setting.settingKey, overrideKey);
                    if (!recheck && hasPrevious) {
                        previous[setting.settingKey] = previousOverrides[overrideKey];
                    }
                }

                if (overrideKeys.size === 0) {
                    continue;
                }
                const ref = `node:${node.id}`;
                maps.push({ ref, level: "node", node, values, previous });
                nodeRefs.set(ref, { nodeId: node.id, overrideKeys });
            }
        }

        if (maps.length > 0) {
            const result = await this.settingsValidator.execute(maps);
            for (const issue of result.issues) {
                const nodeRef = nodeRefs.get(issue.ref);
                if (!nodeRef) {
                    issues.push({
                        path: `settings.${issue.key}`,
                        code: issue.code,
                        message: issue.message
                    });
                    continue;
                }
                const overrideKey = nodeRef.overrideKeys.get(issue.key) ?? issue.key;
                issues.push({
                    path: `nodes.${nodeRef.nodeId}.overrides.${overrideKey}`,
                    nodeId: nodeRef.nodeId,
                    code: issue.code,
                    message: issue.message
                });
            }
            for (const warning of result.warnings) {
                const nodeRef = nodeRefs.get(warning.ref);
                if (!nodeRef) {
                    warnings.push({
                        level: "menu",
                        key: warning.key,
                        code: warning.code,
                        message: warning.message
                    });
                    continue;
                }
                warnings.push({
                    level: "node",
                    nodeId: nodeRef.nodeId,
                    key: nodeRef.overrideKeys.get(warning.key) ?? warning.key,
                    code: warning.code,
                    message: warning.message
                });
            }
        }

        return { settings, tree, issues, warnings };
    }

    /** Drops null overrides of registered node types; an emptied `overrides` is removed. */
    private cleanTree(nodes: NavigationMenuNode[]): NavigationMenuNode[] {
        return nodes.map(node => {
            const children = this.cleanTree(node.children);
            const overrides = MenuSettingsValidatorImpl.ownOverrides(node);
            if (!overrides || !this.nodeTypes.get(node.type)) {
                return { ...node, children };
            }
            const { overrides: _removed, ...rest } = node;
            const cleaned = SettingsInput.withoutNulls(overrides);
            if (Object.keys(cleaned).length === 0) {
                return { ...rest, children };
            }
            return { ...rest, overrides: cleaned, children };
        });
    }

    private static ownOverrides(node: NavigationMenuNode): NavigationSettingsValues | undefined {
        return Object.hasOwn(node, "overrides") ? node.overrides : undefined;
    }
}

export const MenuSettingsValidator = ValidatorAbstraction.createImplementation({
    implementation: MenuSettingsValidatorImpl,
    dependencies: [SettingsValidator, NodeTypeRegistry]
});
