import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { BuildFingerprint as BuildFingerprintAbstraction } from "./abstractions.js";
import type { FingerprintChange } from "~/api/domain/FingerprintChange.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions/index.js";
import { SettingsFieldRegistry } from "~/api/features/SettingsFieldRegistry/abstractions.js";
import type { NavigationMenu } from "~/api/domain/NavigationMenu.js";
import type { NavigationBuildFingerprint } from "~/api/domain/resolvedMenu.js";
import { MenuTree } from "~/api/domain/MenuTree.js";
import { Sha256Hash } from "~/api/domain/Sha256Hash.js";

class BuildFingerprintImpl implements BuildFingerprintAbstraction.Interface {
    public constructor(
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly nodeFields: NodeFieldRegistry.Interface,
        private readonly settingsFields: SettingsFieldRegistry.Interface
    ) {}

    public async compute(menu: NavigationMenu): Promise<NavigationBuildFingerprint> {
        const used = BuildFingerprintImpl.nodesByType([menu]);
        const current = await this.computeCurrent([menu]);

        /*
         * Only the types the menu uses: a type added elsewhere does not change this menu. A used
         * type that is no longer registered is left out, so a diff lists it as removed.
         */
        const nodeTypes: Record<string, string> = {};
        for (const type of used.keys()) {
            if (Object.hasOwn(current.nodeTypes, type)) {
                nodeTypes[type] = current.nodeTypes[type];
            }
        }

        return { ...current, nodeTypes };
    }

    public async computeCurrent(menus: NavigationMenu[]): Promise<NavigationBuildFingerprint> {
        const used = BuildFingerprintImpl.nodesByType(menus);

        // Every registered type, so each menu's diff can look up the types its own tree uses.
        const nodeTypes: Record<string, string> = {};
        for (const nodeType of this.nodeTypes.list()) {
            const typeHash = Sha256Hash.fromValue({
                type: nodeType.type,
                expands: nodeType.expands,
                linkless: nodeType.linkless ?? false,
                overridableSettings: nodeType.overridableSettings ?? []
            });
            nodeTypes[nodeType.type] = typeHash.prefix(16);
        }

        // One `fingerprint` call per type, over the nodes of all menus.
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

        /* Sorted, so the registration order of extensions does not change the hash. */
        const sortedNodeFields = [...this.nodeFields.list()].sort((a, b) =>
            a.fieldId.localeCompare(b.fieldId)
        );
        const settingsKeys = this.settingsFields
            .list()
            .map(field => field.key)
            .sort();
        const nodeFieldsHash = Sha256Hash.fromValue(sortedNodeFields);
        const settingsHash = Sha256Hash.fromValue(settingsKeys);

        return {
            nodeTypes,
            nodeFields: nodeFieldsHash.prefix(16),
            settings: settingsHash.prefix(16),
            contributions
        };
    }

    public diff(
        stored: NavigationBuildFingerprint,
        current: NavigationBuildFingerprint
    ): FingerprintChange[] {
        const nodeTypes = BuildFingerprintImpl.changedKeys(stored.nodeTypes, current.nodeTypes);
        const contributions = BuildFingerprintImpl.changedKeys(
            stored.contributions,
            current.contributions
        );
        return BuildFingerprintImpl.changes(stored, current, nodeTypes, contributions);
    }

    public diffStored(
        stored: NavigationBuildFingerprint,
        current: NavigationBuildFingerprint,
        menu: NavigationMenu
    ): FingerprintChange[] {
        const used = BuildFingerprintImpl.nodesByType([menu]);

        /*
         * The stored types plus the registered types the menu uses: a type missing at build
         * time and registered again is a change, a type only other menus use is not.
         */
        const nodeTypeKeys = new Set(Object.keys(stored.nodeTypes));
        for (const type of used.keys()) {
            if (Object.hasOwn(current.nodeTypes, type)) {
                nodeTypeKeys.add(type);
            }
        }

        const nodeTypes = [...nodeTypeKeys]
            .filter(
                key => !BuildFingerprintImpl.sameValue(stored.nodeTypes, current.nodeTypes, key)
            )
            .sort();
        // Stored keys only: the current contributions cover the models of every menu.
        const contributions = Object.keys(stored.contributions)
            .filter(
                key =>
                    !BuildFingerprintImpl.sameValue(
                        stored.contributions,
                        current.contributions,
                        key
                    )
            )
            .sort();
        return BuildFingerprintImpl.changes(stored, current, nodeTypes, contributions);
    }

    /** The changed parts, given the changed node type and contribution keys. */
    private static changes(
        stored: NavigationBuildFingerprint,
        current: NavigationBuildFingerprint,
        nodeTypes: string[],
        contributions: string[]
    ): FingerprintChange[] {
        const changes: FingerprintChange[] = [];
        if (nodeTypes.length > 0) {
            changes.push({ part: "nodeTypes", names: nodeTypes });
        }
        if (stored.nodeFields !== current.nodeFields) {
            changes.push({ part: "nodeFields", names: [] });
        }
        if (stored.settings !== current.settings) {
            changes.push({ part: "settings", names: [] });
        }
        if (contributions.length > 0) {
            changes.push({ part: "contributions", names: contributions });
        }
        return changes;
    }

    /** The nodes of all menus by node type, in tree order. */
    private static nodesByType(menus: NavigationMenu[]): Map<string, NavigationMenuNode[]> {
        const byType = new Map<string, NavigationMenuNode[]>();
        for (const menu of menus) {
            for (const node of MenuTree.flattenIncluded(menu.tree)) {
                const list = byType.get(node.type);
                if (list) {
                    list.push(node);
                } else {
                    byType.set(node.type, [node]);
                }
            }
        }
        return byType;
    }

    /** A key missing from either side is a change. */
    private static sameValue(
        stored: Record<string, string>,
        current: Record<string, string>,
        key: string
    ): boolean {
        return (
            Object.hasOwn(stored, key) &&
            Object.hasOwn(current, key) &&
            stored[key] === current[key]
        );
    }

    private static changedKeys(
        stored: Record<string, string>,
        current: Record<string, string>
    ): string[] {
        const keys = new Set([...Object.keys(stored), ...Object.keys(current)]);
        return [...keys].filter(key => stored[key] !== current[key]).sort();
    }
}

export const BuildFingerprint = BuildFingerprintAbstraction.createImplementation({
    implementation: BuildFingerprintImpl,
    dependencies: [NodeTypeRegistry, NodeFieldRegistry, SettingsFieldRegistry]
});
