import { CmsGraphQLClient } from "@webiny/app-headless-cms/features/graphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CMS_ENTRY_SELECTION, toCmsEntryOptions } from "~/admin/features/cmsEntrySelection.js";
import type { CmsEntriesEnvelope } from "~/admin/features/cmsEntrySelection.js";
import { SearchEntriesGateway as GatewayAbstraction } from "./abstractions.js";

const SEARCH_ENTRIES = /* GraphQL */ `
    query NavigationMenusCmsSearchEntries($modelIds: [ID!]!, $query: String, $limit: Int) {
        searchContentEntries(modelIds: $modelIds, query: $query, limit: $limit) {
            data {
                ${CMS_ENTRY_SELECTION}
            }
            error {
                code
                message
                data
            }
        }
    }
`;

/** The picker shows the first matches only (Decision 11). */
const LIMIT = 10;

interface SearchEntriesVariables {
    modelIds: string[];
    query: string | null;
    limit: number;
}

interface SearchEntriesResponse {
    searchContentEntries: CmsEntriesEnvelope;
}

class SearchEntriesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: CmsGraphQLClient.Interface) {}

    async execute(modelId: string, query: string): GatewayAbstraction.Return {
        const text = query.trim();
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<
                SearchEntriesResponse,
                SearchEntriesVariables
            >({
                query: SEARCH_ENTRIES,
                variables: { modelIds: [modelId], query: text === "" ? null : text, limit: LIMIT }
            });
            return response.searchContentEntries;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not search the entries." });
        }

        return toCmsEntryOptions(data);
    }
}

export const SearchEntriesGateway = GatewayAbstraction.createImplementation({
    implementation: SearchEntriesGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
