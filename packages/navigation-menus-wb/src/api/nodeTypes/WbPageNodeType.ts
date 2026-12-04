import { z } from "zod";
import { NavigationNodeType } from "@webiny/api-core/features/navigationMenus/index.js";
import { ListPublishedPagesByEntryIdsUseCase } from "~/api/features/ListPublishedPagesByEntryIds/abstractions.js";

class WbPageNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "wbPage";
    public readonly label = "Website page";
    public readonly group = "Website Builder";
    public readonly languageAware = true;
    public readonly expands = false;
    public readonly dataSchema = z
        .object({
            entryId: z.string().min(1),
            rootEntryId: z.string().min(1)
        })
        .strict();

    public constructor(
        private readonly listPublishedPages: ListPublishedPagesByEntryIdsUseCase.Interface
    ) {}

    public titleRequired(): boolean {
        return false;
    }

    public allowsChildren(): boolean {
        return true;
    }

    public watchIds(node: NavigationNodeType.Node): string[] {
        const { entryId, rootEntryId } = node.data as { entryId: string; rootEntryId: string };
        return [...new Set([`wbPage:${entryId}`, `wbPage:${rootEntryId}`])];
    }

    public async resolve(
        nodes: NavigationNodeType.Node[]
    ): Promise<NavigationNodeType.Resolution[]> {
        const entryIds = [...new Set(nodes.map(node => node.data.entryId as string))];
        const result = await this.listPublishedPages.execute(entryIds);
        if (result.isFail()) {
            throw result.error;
        }

        const pages = new Map(result.value.map(page => [page.entryId, page]));

        return nodes.map(node => {
            const page = pages.get(node.data.entryId as string);
            if (!page) {
                return { nodeId: node.id, live: false };
            }
            if (page.path === undefined) {
                return { nodeId: node.id, title: page.title, live: true };
            }
            return { nodeId: node.id, title: page.title, url: page.path, live: true };
        });
    }
}

export const WbPageNodeType = NavigationNodeType.createImplementation({
    implementation: WbPageNodeTypeImpl,
    dependencies: [ListPublishedPagesByEntryIdsUseCase]
});
