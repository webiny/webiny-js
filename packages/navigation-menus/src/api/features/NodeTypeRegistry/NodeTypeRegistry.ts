import { isValidSettingsKey } from "~/api/contracts/index.js";
import { NavigationNodeType } from "~/api/contracts/index.js";
import { NodeTypeRegistry as RegistryAbstraction } from "./abstractions.js";

class NodeTypeRegistryImpl implements RegistryAbstraction.Interface {
    private readonly types = new Map<string, NavigationNodeType.Interface>();

    public constructor(nodeTypes: NavigationNodeType.Interface[]) {
        for (const nodeType of nodeTypes) {
            if (this.types.has(nodeType.type)) {
                throw new Error(`Duplicate navigation node type "${nodeType.type}".`);
            }
            const overrideKeys = new Set<string>();
            const settingKeys = new Set<string>();
            for (const setting of nodeType.overridableSettings ?? []) {
                if (overrideKeys.has(setting.overrideKey)) {
                    throw new Error(
                        `Navigation node type "${nodeType.type}" lists override key "${setting.overrideKey}" twice.`
                    );
                }
                if (settingKeys.has(setting.settingKey)) {
                    throw new Error(
                        `Navigation node type "${nodeType.type}" lists setting key "${setting.settingKey}" twice.`
                    );
                }
                if (!isValidSettingsKey(setting.settingKey)) {
                    throw new Error(
                        `Navigation node type "${nodeType.type}" has an invalid setting key "${setting.settingKey}".`
                    );
                }
                overrideKeys.add(setting.overrideKey);
                settingKeys.add(setting.settingKey);
            }
            this.types.set(nodeType.type, nodeType);
        }
    }

    public get(type: string): NavigationNodeType.Interface | undefined {
        return this.types.get(type);
    }

    public list(): NavigationNodeType.Interface[] {
        return Array.from(this.types.values());
    }
}

export const NodeTypeRegistry = RegistryAbstraction.createImplementation({
    implementation: NodeTypeRegistryImpl,
    dependencies: [[NavigationNodeType, { multiple: true }]]
});
