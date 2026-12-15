import { z } from "zod";
import { NavigationNodeType } from "~/api/contracts/index.js";
import { MenuUrlSafety } from "~/api/contracts/index.js";

class ExternalNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "external";
    public readonly label = "External link";
    public readonly group = "Basic";
    public readonly languageAware = true;
    public readonly expands = false;
    public readonly dataSchema = z
        .object({
            url: z
                .string({
                    error: issue => (issue.input === undefined ? "Enter a URL." : undefined)
                })
                .min(1, { error: "Enter a URL.", abort: true })
                .max(2048)
                .refine(value => MenuUrlSafety.isSafe(value), {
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
            if (typeof url !== "string" || !MenuUrlSafety.isSafe(url)) {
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
