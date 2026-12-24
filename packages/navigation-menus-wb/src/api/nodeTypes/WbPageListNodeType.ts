import { ListTitleRequirement } from "@webiny/navigation-menus/shared/ListTitleRequirement.js";
import { ListQueryErrorKey } from "@webiny/navigation-menus/api/contracts/index.js";
import { NavigationNodeType } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationNodeExpansion } from "@webiny/navigation-menus/api/contracts/index.js";
import type { NavigationNodeLanguageMapping } from "@webiny/navigation-menus/api/contracts/index.js";
import { ListLanguagesUseCase } from "@webiny/languages/exports/api/languages.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { forEachWithConcurrency } from "@webiny/utils";
import { PageListQuerySchema } from "~/api/domain/PageListQuerySchema.js";
import { PageListWherePaths } from "~/api/domain/PageListWherePaths.js";
import { WbPageWatchIds } from "~/api/domain/WbPageWatchIds.js";
import { ListPublishedPagesUseCase } from "~/api/features/ListPublishedPages/abstractions/index.js";

const EXPAND_CONCURRENCY = 5;

class WbPageListNodeTypeImpl implements NavigationNodeType.Interface {
    public readonly type = "wbPageList";
    public readonly label = "Page list";
    public readonly group = "Website Builder";
    public readonly languageAware = true;
    public readonly expands = true;
    public readonly dataSchema = PageListQuerySchema.schema;

    public constructor(
        private readonly listPublishedPages: ListPublishedPagesUseCase.Interface,
        private readonly identityContext: IdentityContext.Interface,
        private readonly listLanguages: ListLanguagesUseCase.Interface | undefined
    ) {}

    public titleRequired(node: NavigationNodeType.Node): boolean {
        return ListTitleRequirement.for(node);
    }

    public allowsChildren(): boolean {
        return false;
    }

    public watchIds(): string[] {
        return [WbPageWatchIds.ANY];
    }

    public async describe(): Promise<Record<string, unknown>> {
        return {
            fields: [
                {
                    id: "path",
                    label: "Path",
                    valueType: "text",
                    operators: ["eq", "startsWith"],
                    sortable: false
                },
                {
                    id: "title",
                    label: "Title",
                    valueType: "text",
                    operators: ["eq", "contains"],
                    sortable: false
                },
                {
                    id: "folderId",
                    label: "Folder",
                    valueType: "text",
                    operators: ["eq"],
                    sortable: false
                },
                {
                    id: "publishedOn",
                    label: "Published on",
                    valueType: "date",
                    operators: [],
                    sortable: true
                }
            ],
            maxLimit: PageListQuerySchema.MAX_LIMIT
        };
    }

    public async resolve(
        nodes: NavigationNodeType.Node[]
    ): Promise<NavigationNodeType.Resolution[]> {
        return nodes.map(node => ({ nodeId: node.id, live: true }));
    }

    public async expand(
        nodes: NavigationNodeType.Node[],
        context: NavigationNodeType.Context
    ): Promise<NavigationNodeExpansion[]> {
        const expansions = new Map<string, NavigationNodeExpansion>();

        await forEachWithConcurrency(nodes, EXPAND_CONCURRENCY, async node => {
            const parsed = PageListQuerySchema.schema.safeParse(node.data);
            if (!parsed.success) {
                const errorKey = ListQueryErrorKey.from(parsed.error.issues[0]?.path[0]);
                expansions.set(node.id, {
                    nodeId: node.id,
                    nodes: [],
                    error: {
                        code: "operatorNotAllowed",
                        field: errorKey.field,
                        area: errorKey.area,
                        message:
                            parsed.error.issues[0]?.message ?? "The page list query is invalid."
                    }
                });
                return;
            }

            const result = await this.listPublishedPages.execute({
                ...parsed.data,
                language: context.language
            });
            if (result.isFail()) {
                throw result.error;
            }

            expansions.set(node.id, {
                nodeId: node.id,
                totalCount: result.value.totalCount,
                nodes: result.value.pages.map(page => ({
                    key: page.entryId,
                    type: "wbPage",
                    title: page.title,
                    url: page.path,
                    watchIds: []
                }))
            });
        });

        return nodes.map(node => expansions.get(node.id) ?? { nodeId: node.id, nodes: [] });
    }

    public async mapToLanguage(
        nodes: NavigationNodeType.Node[],
        language: string
    ): Promise<NavigationNodeLanguageMapping[]> {
        if (!this.listLanguages) {
            return nodes.map(node => ({ nodeId: node.id, data: node.data }));
        }

        const parsedNodes = nodes.map(node => ({
            node,
            parsed: PageListQuerySchema.schema.safeParse(node.data)
        }));
        const needsRewrite = parsedNodes.some(
            ({ parsed }) =>
                parsed.success && parsed.data.where && PageListWherePaths.has(parsed.data.where)
        );
        if (!needsRewrite) {
            return nodes.map(node => ({ nodeId: node.id, data: node.data }));
        }

        const listLanguages = this.listLanguages;
        const result = await this.identityContext.withoutAuthorization(() => {
            return listLanguages.execute();
        });
        if (result.isFail()) {
            throw result.error;
        }
        const codes = result.value.map(item => item.code);
        const defaultCode = result.value.find(item => item.isDefault)?.code;

        return parsedNodes.map(({ node, parsed }) => {
            if (!parsed.success || !parsed.data.where) {
                return { nodeId: node.id, data: node.data };
            }
            const where = PageListWherePaths.rewrite({
                where: parsed.data.where,
                language,
                codes,
                defaultCode
            });
            return { nodeId: node.id, data: { ...node.data, where } };
        });
    }
}

export const WbPageListNodeType = NavigationNodeType.createImplementation({
    implementation: WbPageListNodeTypeImpl,
    dependencies: [
        ListPublishedPagesUseCase,
        IdentityContext,
        [ListLanguagesUseCase, { optional: true }]
    ]
});
