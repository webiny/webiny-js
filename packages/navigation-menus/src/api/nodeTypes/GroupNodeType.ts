import { z } from "zod";
import { NavigationNodeType } from "@webiny/api-core/features/navigationMenus/index.js";

class GroupNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "group";
    public readonly label = "Group";
    public readonly group = "Basic";
    public readonly languageAware = true;
    public readonly expands = false;
    public readonly linkless = true;
    public readonly dataSchema = z.object({}).strict();

    public titleRequired(): boolean {
        return true;
    }

    public allowsChildren(): boolean {
        return true;
    }

    public watchIds(): string[] {
        return [];
    }

    public async resolve(
        nodes: NavigationNodeType.Node[]
    ): Promise<NavigationNodeType.Resolution[]> {
        return nodes.map(node => ({ nodeId: node.id, live: true }));
    }
}

export const GroupNodeType = NavigationNodeType.createImplementation({
    implementation: GroupNodeTypeImpl,
    dependencies: []
});
