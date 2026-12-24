import { NavigationNodeType } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationNodeLanguageMapping } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationPage } from "~/api/domain/NavigationPage.js";
import { wbPageNodeDataSchema } from "~/api/domain/WbPageNodeData.js";
import { WbPageWatchIds } from "~/api/domain/WbPageWatchIds.js";
import { ListPageTranslationsUseCase } from "~/api/features/ListPageTranslations/abstractions/index.js";
import { ListPublishedPagesByEntryIdsUseCase } from "~/api/features/ListPublishedPagesByEntryIds/abstractions/index.js";

class WbPageNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "wbPage";
    public readonly label = "Website page";
    public readonly group = "Website Builder";
    public readonly languageAware = true;
    public readonly expands = false;
    public readonly dataSchema = wbPageNodeDataSchema;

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
        // The builder does not validate before calling node types: corrupt data watches nothing.
        const parsed = wbPageNodeDataSchema.safeParse(node.data);
        if (!parsed.success) {
            return [];
        }
        const { entryId, rootEntryId } = parsed.data;
        return WbPageWatchIds.node(entryId, rootEntryId);
    }

    public async resolve(
        nodes: NavigationNodeType.Node[]
    ): Promise<NavigationNodeType.Resolution[]> {
        // Corrupt data resolves as not live instead of throwing.
        const parsed = nodes.map(node => ({
            node,
            data: wbPageNodeDataSchema.safeParse(node.data)
        }));
        const wantedIds = parsed.flatMap(item => {
            return item.data.success ? [item.data.data.entryId] : [];
        });
        const entryIds = [...new Set(wantedIds)];
        const result = await this.listPublishedPages.execute(entryIds);
        if (result.isFail()) {
            throw result.error;
        }

        const pagesEntries = result.value.map((page): [string, NavigationPage] => [
            page.entryId,
            page
        ]);
        const pages = new Map(pagesEntries);

        return parsed.map(({ node, data }) => {
            if (!data.success) {
                return { nodeId: node.id, live: false };
            }
            const page = pages.get(data.data.entryId);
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
        // The contract does not promise validated data: a node that fails the schema maps to null.
        const parsed = nodes.map(node => ({
            node,
            parsed: wbPageNodeDataSchema.safeParse(node.data)
        }));
        const wantedRoots = parsed.flatMap(item => {
            return item.parsed.success ? [item.parsed.data.rootEntryId] : [];
        });
        const rootEntryIds = [...new Set(wantedRoots)];
        const result = await this.listPageTranslations.execute({ rootEntryIds, language });
        if (result.isFail()) {
            throw result.error;
        }

        return parsed.map(({ node, parsed: data }) => {
            if (!data.success) {
                return { nodeId: node.id, data: null };
            }
            const { rootEntryId } = data.data;
            let page: NavigationPage | undefined;
            if (Object.hasOwn(result.value, rootEntryId)) {
                page = result.value[rootEntryId];
            }
            if (!page) {
                return { nodeId: node.id, data: null };
            }
            return {
                nodeId: node.id,
                data: { entryId: page.entryId, rootEntryId },
                title: page.title
            };
        });
    }
}

export const WbPageNodeType = NavigationNodeType.createImplementation({
    implementation: WbPageNodeTypeImpl,
    dependencies: [ListPublishedPagesByEntryIdsUseCase, ListPageTranslationsUseCase]
});
