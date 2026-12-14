import { CmsGraphQLClient } from "@webiny/app-headless-cms/features/graphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CMS_ENTRY_SELECTION } from "~/admin/features/cmsEntrySelection.js";
import { toCmsEntryOptions } from "~/admin/features/cmsEntrySelection.js";
import type { CmsEntriesEnvelope } from "~/admin/features/cmsEntrySelection.js";
import { GetEntriesByIdsGateway as GatewayAbstraction } from "./abstractions.js";

const GET_ENTRIES = /* GraphQL */ `
    query NavigationMenusCmsGetEntriesByIds($entries: [CmsModelEntryInput!]!) {
        getLatestContentEntries(entries: $entries) {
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

interface EntryReference {
    modelId: string;
    id: string;
}

interface GetEntriesVariables {
    entries: EntryReference[];
}

interface GetEntriesResponse {
    getLatestContentEntries: CmsEntriesEnvelope;
}

/**
 * The entries' latest revisions in one read. An entry the API does not return (deleted, or one the
 * user cannot open) is simply absent.
 */
class GetEntriesByIdsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private readonly client: CmsGraphQLClient.Interface) {}

    async execute(modelId: string, entryIds: string[]): GatewayAbstraction.Return {
        if (entryIds.length === 0) {
            return [];
        }
        const entries = entryIds.map(entryId => ({ modelId, id: entryId }));
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetEntriesResponse, GetEntriesVariables>({
                query: GET_ENTRIES,
                variables: { entries }
            });
            return response.getLatestContentEntries;
        });

        if (data === null) {
            throw new GatewayError({ message: "Could not load the entries." });
        }

        return toCmsEntryOptions(data);
    }
}

export const GetEntriesByIdsGateway = GatewayAbstraction.createImplementation({
    implementation: GetEntriesByIdsGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
