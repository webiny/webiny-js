import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { MenuSummaryList } from "~/admin/domain/MenuSummary.js";
import { ListMenuSummariesGateway as GatewayAbstraction } from "./abstractions/index.js";

const LIST_MENU_SUMMARIES = /* GraphQL */ `
    query ListMenuSummaries {
        navigationMenus {
            listMenuSummaries {
                data {
                    items {
                        menuId
                        title
                        language
                        status
                        version
                        savedOn
                        savedBy {
                            id
                            displayName
                            type
                        }
                        modifiedBySync
                        groupId
                        slug
                        isRoot
                        rootMenuId
                        copyCount
                        syncMode
                        publishedRevisionId
                        changesPending
                        slugConflict
                        duplicating
                        duplicate {
                            created
                            total
                            running
                        }
                        build {
                            building
                            builtAt
                            error {
                                message
                                at
                            }
                            failedLanguages
                            languages
                        }
                        issues {
                            broken
                            urlNotBuilt
                            unknownType
                            queryInvalid
                        }
                        translation {
                            nodes
                            translated
                            needsTranslation
                            missingTranslation
                        }
                        syncError {
                            message
                            at
                        }
                        needsAttention
                    }
                    truncated
                }
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

interface ListMenuSummariesEnvelope {
    data: MenuSummaryList | null;
    error: GraphQLResponseEnvelopeError | null;
}

interface ListMenuSummariesNavigationMenus {
    listMenuSummaries: ListMenuSummariesEnvelope;
}

interface ListMenuSummariesResponse {
    navigationMenus: ListMenuSummariesNavigationMenus;
}

class ListMenuSummariesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListMenuSummariesResponse>({
                query: LIST_MENU_SUMMARIES
            });
            return response.navigationMenus.listMenuSummaries;
        });

        if (!data) {
            throw new GatewayError({ message: "Could not list the menus." });
        }

        return data;
    }
}

export const ListMenuSummariesGateway = GatewayAbstraction.createImplementation({
    implementation: ListMenuSummariesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
