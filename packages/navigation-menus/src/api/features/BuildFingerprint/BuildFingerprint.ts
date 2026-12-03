import { createHash } from "node:crypto";
import stringify from "fast-json-stable-stringify";
import type { NavigationMenuNode } from "@webiny/api-core/features/navigationMenus/index.js";
import { BuildFingerprint as BuildFingerprintAbstraction } from "./abstractions.js";
import type { FingerprintChange } from "./abstractions.js";
import { NodeTypeRegistry } from "../NodeTypeRegistry/abstractions.js";
import { NodeFieldRegistry } from "../NodeFields/abstractions.js";
import { SettingsFieldRegistry } from "../SettingsFieldRegistry/abstractions.js";
import type { NavigationMenu } from "../../domain/NavigationMenu.js";
import type { NavigationBuildFingerprint } from "../../domain/resolvedMenu.js";

const hash = (value: unknown): string =>
    createHash("sha256").update(stringify(value)).digest("hex").slice(0, 16);

const collectNodesByType = (
    nodes: NavigationMenuNode[],
    byType: Map<string, NavigationMenuNode[]>
): void => {
    for (const node of nodes) {
        const list = byType.get(node.type);
        if (list) {
            list.push(node);
        } else {
            byType.set(node.type, [node]);
        }
        collectNodesByType(node.children, byType);
    }
};

const changedKeys = (stored: Record<string, string>, current: Record<string, string>): string[] => {
    const keys = new Set([...Object.keys(stored), ...Object.keys(current)]);
    return [...keys].filter(key => stored[key] !== current[key]).sort();
};

class BuildFingerprintImpl implements BuildFingerprintAbstraction.Interface {
    public constructor(
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly nodeFields: NodeFieldRegistry.Interface,
        private readonly settingsFields: SettingsFieldRegistry.Interface
    ) {}

    public async compute(menu: NavigationMenu): Promise<NavigationBuildFingerprint> {
        const used = new Map<string, NavigationMenuNode[]>();
        collectNodesByType(menu.tree, used);

        // Only the types the menu uses: a type added elsewhere does not change this menu. A used
        // type that is no longer registered is left out, so a diff lists it as removed.
        const nodeTypes: Record<string, string> = {};
        for (const type of used.keys()) {
            const nodeType = this.nodeTypes.get(type);
            if (!nodeType) {
                continue;
            }
            nodeTypes[nodeType.type] = hash({
                type: nodeType.type,
                expands: nodeType.expands,
                linkless: nodeType.linkless ?? false,
                overridableSettings: nodeType.overridableSettings ?? []
            });
        }

        const contributions: Record<string, string> = {};
        for (const [type, nodes] of used) {
            const nodeType = this.nodeTypes.get(type);
            if (!nodeType?.fingerprint) {
                continue;
            }
            const parts = await nodeType.fingerprint(nodes);
            for (const [key, value] of Object.entries(parts)) {
                contributions[`${type}:${key}`] = value;
            }
        }

        return {
            nodeTypes,
            // Sorted, so the registration order of extensions does not change the hash.
            nodeFields: hash(
                [...this.nodeFields.list()].sort((a, b) => a.fieldId.localeCompare(b.fieldId))
            ),
            settings: hash(
                this.settingsFields
                    .list()
                    .map(field => field.key)
                    .sort()
            ),
            contributions
        };
    }

    public diff(
        stored: NavigationBuildFingerprint,
        current: NavigationBuildFingerprint
    ): FingerprintChange[] {
        const changes: FingerprintChange[] = [];
        const nodeTypes = changedKeys(stored.nodeTypes, current.nodeTypes);
        if (nodeTypes.length > 0) {
            changes.push({ part: "nodeTypes", names: nodeTypes });
        }
        if (stored.nodeFields !== current.nodeFields) {
            changes.push({ part: "nodeFields", names: [] });
        }
        if (stored.settings !== current.settings) {
            changes.push({ part: "settings", names: [] });
        }
        const contributions = changedKeys(stored.contributions, current.contributions);
        if (contributions.length > 0) {
            changes.push({ part: "contributions", names: contributions });
        }
        return changes;
    }
}

export const BuildFingerprint = BuildFingerprintAbstraction.createImplementation({
    implementation: BuildFingerprintImpl,
    dependencies: [NodeTypeRegistry, NodeFieldRegistry, SettingsFieldRegistry]
});
