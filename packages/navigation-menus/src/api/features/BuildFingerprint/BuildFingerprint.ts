import { createHash } from "node:crypto";
import stringify from "fast-json-stable-stringify";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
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

/** A key missing from either side is a change. */
const sameValue = (
    stored: Record<string, string>,
    current: Record<string, string>,
    key: string
): boolean =>
    Object.hasOwn(stored, key) && Object.hasOwn(current, key) && stored[key] === current[key];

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
        const used = new Map<string, NavigationMenuNode[]>();
        for (const menu of menus) {
            collectNodesByType(menu.tree, used);
        }

        // Every registered type, so each menu's diff can look up the types its own tree uses.
        const nodeTypes: Record<string, string> = {};
        for (const nodeType of this.nodeTypes.list()) {
            nodeTypes[nodeType.type] = hash({
                type: nodeType.type,
                expands: nodeType.expands,
                linkless: nodeType.linkless ?? false,
                overridableSettings: nodeType.overridableSettings ?? []
            });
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

        return {
            nodeTypes,
            nodeFields: hash(sortedNodeFields),
            settings: hash(settingsKeys),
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

    public diffStored(
        stored: NavigationBuildFingerprint,
        current: NavigationBuildFingerprint,
        menu: NavigationMenu
    ): FingerprintChange[] {
        const used = new Map<string, NavigationMenuNode[]>();
        collectNodesByType(menu.tree, used);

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

        const changes: FingerprintChange[] = [];
        const nodeTypes = [...nodeTypeKeys]
            .filter(key => !sameValue(stored.nodeTypes, current.nodeTypes, key))
            .sort();
        if (nodeTypes.length > 0) {
            changes.push({ part: "nodeTypes", names: nodeTypes });
        }
        if (stored.nodeFields !== current.nodeFields) {
            changes.push({ part: "nodeFields", names: [] });
        }
        if (stored.settings !== current.settings) {
            changes.push({ part: "settings", names: [] });
        }
        // Stored keys only: the current contributions cover the models of every menu.
        const contributions = Object.keys(stored.contributions)
            .filter(key => !sameValue(stored.contributions, current.contributions, key))
            .sort();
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
