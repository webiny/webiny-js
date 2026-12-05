import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import {
    NavigationMenuGatewayError,
    TRANSPORT_ERROR_CODE
} from "~/admin/domain/NavigationMenuGatewayError.js";
import type { MenuSummaryList } from "~/admin/domain/MenuSummary.js";
import { ListMenuSummariesGateway as GatewayAbstraction } from "./abstractions.js";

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

interface ListMenuSummariesErrorEnvelope {
    code: string | null;
    message: string | null;
    data: Record<string, unknown> | null;
}

interface ListMenuSummariesEnvelope {
    data: MenuSummaryList | null;
    error: ListMenuSummariesErrorEnvelope | null;
}

interface ListMenuSummariesNavigationMenus {
    listMenuSummaries: ListMenuSummariesEnvelope;
}

interface ListMenuSummariesResponse {
    navigationMenus: ListMenuSummariesNavigationMenus;
}

class ListMenuSummariesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: MainGraphQLClient.Interface) {}

    async execute(): Promise<MenuSummaryList> {
        let envelope: ListMenuSummariesEnvelope;
        try {
            const response = await this.client.execute<ListMenuSummariesResponse>({
                query: LIST_MENU_SUMMARIES
            });
            envelope = response.navigationMenus.listMenuSummaries;
        } catch (e) {
            throw new NavigationMenuGatewayError({
                code: TRANSPORT_ERROR_CODE,
                message: e instanceof Error ? e.message : "Could not list the menus.",
                data: null
            });
        }

        if (envelope.error || !envelope.data) {
            throw new NavigationMenuGatewayError({
                code: envelope.error?.code || TRANSPORT_ERROR_CODE,
                message: envelope.error?.message || "Could not list the menus.",
                data: envelope.error?.data ?? null
            });
        }

        return envelope.data;
    }
}

export const ListMenuSummariesGateway = GatewayAbstraction.createImplementation({
    implementation: ListMenuSummariesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
