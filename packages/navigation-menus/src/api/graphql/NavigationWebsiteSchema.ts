import { createHash } from "node:crypto";
import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { GetWebsiteMenuUseCase } from "~/api/features/GetWebsiteMenu/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions/index.js";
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
        let extensionsType = "";
        if (hasExtensions) {
            const extensionFields = fields.map(
                field => `${field.fieldId}: ${GRAPHQL_TYPES[field.type]}`
            );
            extensionsType = `
            type NavigationMenuNodeExtensions {
                ${extensionFields.join("\n")}
            }
            `;
        }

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

            extend type NavigationMenusQuery {
                getNavigationMenu(slug: String!, language: String): NavigationWebsiteMenuResponse!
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
                        nodes: NavigationWebsiteSchema_.flatten(menu.nodes, null, [])
                    });
                };
            }
        });

        return builder;
    }

    /** Depth-first, parents before their children. */
    private static flatten(
        nodes: ResolvedNavigationNode[],
        parentId: string | null,
        into: IWebsiteNode[]
    ): IWebsiteNode[] {
        for (const node of nodes) {
            const { children, ...rest } = node;
            into.push({ ...rest, parentId });
            NavigationWebsiteSchema_.flatten(children, node.id, into);
        }
        return into;
    }
}

export const NavigationWebsiteSchema = GraphQLSchemaFactory.createImplementation({
    implementation: NavigationWebsiteSchema_,
    dependencies: [NodeFieldRegistry]
});
