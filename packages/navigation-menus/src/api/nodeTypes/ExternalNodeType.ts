import { z } from "zod";
import { NavigationNodeType } from "@webiny/api-core/features/navigationMenus/index.js";

class ExternalNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "external";
    public readonly label = "External link";
    public readonly languageAware = true;
    public readonly expands = false;
    public readonly dataSchema = z.object({ url: z.string().min(1).max(2048) }).strict();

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
        return nodes.map(node => ({
            nodeId: node.id,
            live: true,
            url: node.data.url as string
        }));
    }
}

export const ExternalNodeType = NavigationNodeType.createImplementation({
    implementation: ExternalNodeTypeImpl,
    dependencies: []
});
