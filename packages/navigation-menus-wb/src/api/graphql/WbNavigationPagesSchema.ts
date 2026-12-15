import { GraphQLSchemaFactory } from "@webiny/api-graphql/graphql/abstractions.js";
import { staticSchemaKey } from "@webiny/api-graphql/graphql/staticSchemaKey.js";
import { Response } from "@webiny/api-graphql";
import { ErrorResponse } from "@webiny/api-graphql";
import { SearchNavigationPagesUseCase } from "~/api/features/SearchNavigationPages/abstractions/index.js";
import { GetNavigationPagesByEntryIdsUseCase } from "~/api/features/GetNavigationPagesByEntryIds/abstractions/index.js";

interface SearchPagesArgs {
    search?: string | null;
    language?: string | null;
    limit?: number | null;
}

interface GetPagesByEntryIdsArgs {
    entryIds: string[];
    language?: string | null;
}

/** The navigation menus page picker's reads (`navigationMenusWb`). */
class WbNavigationPagesSchemaImpl implements GraphQLSchemaFactory.Interface {
    public getSchemaKey = staticSchemaKey("navigationMenusWb/WbNavigationPagesSchema");

    async execute(
        builder: GraphQLSchemaFactory.SchemaBuilder
    ): Promise<GraphQLSchemaFactory.SchemaBuilder> {
        builder.addTypeDefs(/* GraphQL */ `
            type NavigationMenusWbError {
                code: String
                message: String
                data: JSON
                stack: String
            }

            type WbNavigationPage {
                entryId: String!
                rootEntryId: String!
                title: String!
                path: String
                language: String
                isDraft: Boolean!
                languageMismatch: Boolean!
            }

            type WbNavigationPagesResponse {
                data: [WbNavigationPage!]
                error: NavigationMenusWbError
            }

            type NavigationMenusWbQuery {
                searchPages(
                    search: String
                    language: String
                    limit: Int
                ): WbNavigationPagesResponse!
                getPagesByEntryIds(
                    entryIds: [String!]!
                    language: String
                ): WbNavigationPagesResponse!
            }

            extend type Query {
                navigationMenusWb: NavigationMenusWbQuery!
            }
        `);

        builder.addResolver({
            path: "Query.navigationMenusWb",
            dependencies: [],
            resolver: () => () => ({})
        });

        builder.addResolver<SearchPagesArgs>({
            path: "NavigationMenusWbQuery.searchPages",
            dependencies: [SearchNavigationPagesUseCase],
            resolver: (searchPages: SearchNavigationPagesUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await searchPages.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        builder.addResolver<GetPagesByEntryIdsArgs>({
            path: "NavigationMenusWbQuery.getPagesByEntryIds",
            dependencies: [GetNavigationPagesByEntryIdsUseCase],
            resolver: (getPages: GetNavigationPagesByEntryIdsUseCase.Interface) => {
                return async ({ args }) => {
                    const result = await getPages.execute(args);
                    if (result.isFail()) {
                        return new ErrorResponse(result.error);
                    }
                    return new Response(result.value);
                };
            }
        });

        return builder;
    }
}

export const WbNavigationPagesSchema = GraphQLSchemaFactory.createImplementation({
    implementation: WbNavigationPagesSchemaImpl,
    dependencies: []
});
