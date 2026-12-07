import { createHash } from "node:crypto";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { GetWebsiteMenuUseCase } from "~/api/features/GetWebsiteMenu/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions.js";
import type { NodeFieldType } from "~/api/features/NodeFields/types.js";
import type { ResolvedNavigationNode } from "~/api/domain/resolvedMenu.js";

interface IWebsiteMenuArgs {
    slug: string;
    language?: string;
}

interface IWebsiteNode {
    id: string;
    parentId: string | null;
    type: string;
    title: string;
    url: string | null;
    path: string | null;
    openIn?: "self" | "blank";
    generated: boolean;
    extensions: Record<string, unknown>;
}

const GRAPHQL_TYPES: Record<NodeFieldType, string> = {
    text: "String",
    longText: "String",
    select: "String",
    date: "String",
    number: "Float",
    boolean: "Boolean"
};

/** Depth-first, parents before their children. */
const flatten = (
    nodes: ResolvedNavigationNode[],
    parentId: string | null,
    into: IWebsiteNode[]
): IWebsiteNode[] => {
    for (const node of nodes) {
        const { children, ...rest } = node;
        into.push({ ...rest, parentId });
        flatten(children, node.id, into);
    }
    return into;
};

/** The public tree node: the typed node's fields plus children, no parentId. */
const toTreeNode = (node: ResolvedNavigationNode): ResolvedNavigationNode => ({
    id: node.id,
    type: node.type,
    title: node.title,
    url: node.url,
    path: node.path,
    openIn: node.openIn,
    generated: node.generated,
    extensions: node.extensions,
    children: node.children.map(toTreeNode)
});

class NavigationWebsiteSchema_ implements GraphQLSchemaFactory.Interface {
    constructor(private readonly nodeFields: NodeFieldRegistry.Interface) {}

    public getSchemaKey = (): string => {
        const fields = this.nodeFields.list().map(field => `${field.fieldId}:${field.type}`);
        const hash = createHash("sha256").update(fields.join("\n")).digest("hex").slice(0, 16);
        return `navigationMenus/NavigationWebsiteSchema:${hash}`;
    };

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        const fields = this.nodeFields.list();
        const hasExtensions = fields.length > 0;
        const extensionsType = hasExtensions
            ? `
            type NavigationMenuNodeExtensions {
                ${fields.map(field => `${field.fieldId}: ${GRAPHQL_TYPES[field.type]}`).join("\n")}
            }
            `
            : "";

        builder.addTypeDefs(/* GraphQL */ `
            ${extensionsType}

            type NavigationWebsiteNode {
                id: ID!
                parentId: ID
                type: String!
                title: String!
                url: String
                path: String
                openIn: String
                generated: Boolean!
                ${hasExtensions ? "extensions: NavigationMenuNodeExtensions" : ""}
            }

            type NavigationWebsiteMenu {
                slug: String!
                language: String
                nodes: [NavigationWebsiteNode!]!
            }

            type NavigationWebsiteMenuResponse {
                data: NavigationWebsiteMenu
                error: NavigationMenuError
            }

            type NavigationMenuTree {
                slug: String!
                language: String
                nodes: JSON!
            }

            type NavigationMenuTreeResponse {
                data: NavigationMenuTree
                error: NavigationMenuError
            }

            extend type NavigationMenusQuery {
                getNavigationMenu(slug: String!, language: String): NavigationWebsiteMenuResponse!
                getNavigationMenuTree(slug: String!, language: String): NavigationMenuTreeResponse!
            }
        `);

        builder.addResolver<IWebsiteMenuArgs>({
            path: "NavigationMenusQuery.getNavigationMenu",
            dependencies: [GetWebsiteMenuUseCase],
            resolver: (getWebsiteMenu: GetWebsiteMenuUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await getWebsiteMenu.execute({
                        slug: args.slug,
                        language: args.language
                    });
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    const menu = result.value;
                    return new Response({
                        slug: menu.slug,
                        language: menu.language ?? null,
                        nodes: flatten(menu.nodes, null, [])
                    });
                };
            }
        });

        builder.addResolver<IWebsiteMenuArgs>({
            path: "NavigationMenusQuery.getNavigationMenuTree",
            dependencies: [GetWebsiteMenuUseCase],
            resolver: (getWebsiteMenu: GetWebsiteMenuUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await getWebsiteMenu.execute({
                        slug: args.slug,
                        language: args.language
                    });
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    const menu = result.value;
                    return new Response({
                        slug: menu.slug,
                        language: menu.language ?? null,
                        nodes: menu.nodes.map(toTreeNode)
                    });
                };
            }
        });

        return builder;
    }
}

export const NavigationWebsiteSchema = GraphQLSchemaFactory.createImplementation({
    implementation: NavigationWebsiteSchema_,
    dependencies: [NodeFieldRegistry]
});
