import { z } from "zod";
import {
    NavigationNodeType,
    isSafeMenuUrl
} from "@webiny/api-core/features/navigationMenus/index.js";

class ExternalNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "external";
    public readonly label = "External link";
    public readonly group = "Basic";
    public readonly languageAware = true;
    public readonly expands = false;
    public readonly dataSchema = z
        .object({
            url: z.string().min(1).max(2048).refine(isSafeMenuUrl, {
                message: "URL must be an http(s), mailto or tel link, or start with /, # or ?."
            })
        })
        .strict();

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
        return nodes.map(node => {
            const url = node.data.url;
            if (typeof url !== "string" || !isSafeMenuUrl(url)) {
                return { nodeId: node.id, live: true };
            }
            return { nodeId: node.id, live: true, url };
        });
    }
}

export const ExternalNodeType = NavigationNodeType.createImplementation({
    implementation: ExternalNodeTypeImpl,
    dependencies: []
});
