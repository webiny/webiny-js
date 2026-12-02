import { NavigationNodeType } from "@webiny/api-core/features/navigationMenus/index.js";
import { NodeTypeRegistry as RegistryAbstraction } from "./abstractions.js";

class NodeTypeRegistryImpl implements RegistryAbstraction.Interface {
    private readonly types = new Map<string, NavigationNodeType.Interface>();

    public constructor(nodeTypes: NavigationNodeType.Interface[]) {
        for (const nodeType of nodeTypes) {
            if (this.types.has(nodeType.type)) {
                throw new Error(`Duplicate navigation node type "${nodeType.type}".`);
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
