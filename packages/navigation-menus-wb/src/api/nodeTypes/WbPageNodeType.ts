import { z } from "zod";
import {
    NavigationNodeType,
    type NavigationNodeLanguageMapping
} from "@webiny/api-core/features/navigationMenus/index.js";
import { ListPageTranslationsUseCase } from "~/api/features/ListPageTranslations/abstractions.js";
import { ListPublishedPagesByEntryIdsUseCase } from "~/api/features/ListPublishedPagesByEntryIds/abstractions.js";

interface WbPageNodeData {
    entryId: string;
    rootEntryId: string;
}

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
        private readonly listPublishedPages: ListPublishedPagesByEntryIdsUseCase.Interface,
        private readonly listPageTranslations: ListPageTranslationsUseCase.Interface
    ) {}

    public titleRequired(): boolean {
        return false;
    }

    public allowsChildren(): boolean {
        return true;
    }

    public watchIds(node: NavigationNodeType.Node): string[] {
        const { entryId, rootEntryId } = node.data as unknown as WbPageNodeData;
        return [...new Set([`wbPage:${entryId}`, `wbPage:${rootEntryId}`])];
    }

    public async resolve(
        nodes: NavigationNodeType.Node[]
    ): Promise<NavigationNodeType.Resolution[]> {
        const entryIds = [
            ...new Set(nodes.map(node => (node.data as unknown as WbPageNodeData).entryId))
        ];
        const result = await this.listPublishedPages.execute(entryIds);
        if (result.isFail()) {
            throw result.error;
        }

        const pages = new Map(result.value.map(page => [page.entryId, page]));

        return nodes.map(node => {
            const page = pages.get((node.data as unknown as WbPageNodeData).entryId);
            if (!page) {
                return { nodeId: node.id, live: false };
            }
            if (page.path === undefined) {
                return { nodeId: node.id, title: page.title, live: true };
            }
            return { nodeId: node.id, title: page.title, url: page.path, live: true };
        });
    }

    public async mapToLanguage(
        nodes: NavigationNodeType.Node[],
        language: string
    ): Promise<NavigationNodeLanguageMapping[]> {
        const rootEntryIds = [
            ...new Set(nodes.map(node => (node.data as unknown as WbPageNodeData).rootEntryId))
        ];
        const result = await this.listPageTranslations.execute({ rootEntryIds, language });
        if (result.isFail()) {
            throw result.error;
        }

        return nodes.map(node => {
            const { rootEntryId } = node.data as unknown as WbPageNodeData;
            const page = Object.hasOwn(result.value, rootEntryId)
                ? result.value[rootEntryId]
                : undefined;
            if (!page) {
                return { nodeId: node.id, data: null };
            }
            return { nodeId: node.id, data: { entryId: page.entryId, rootEntryId } };
        });
    }
}

export const WbPageNodeType = NavigationNodeType.createImplementation({
    implementation: WbPageNodeTypeImpl,
    dependencies: [ListPublishedPagesByEntryIdsUseCase, ListPageTranslationsUseCase]
});
