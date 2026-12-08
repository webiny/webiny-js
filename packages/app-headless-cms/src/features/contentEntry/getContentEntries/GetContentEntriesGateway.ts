import { GatewayError } from "@webiny/app/errors/index.js";
import { CmsGraphQLClient } from "~/features/graphQLClient/abstractions.js";
import type { CmsErrorResponse } from "~/types.js";
import type { CmsReferenceEntry } from "../refTypes.js";
import { REFERENCE_ENTRY_FIELDS } from "../refTypes.js";
import { GetContentEntriesGateway as GatewayAbstraction } from "./abstractions.js";
import { type IGetContentEntriesGatewayParams } from "./abstractions.js";

interface GetContentEntriesResponse {
    latest: {
        data: CmsReferenceEntry[] | null;
        error: CmsErrorResponse | null;
    };
    published: {
        data: CmsReferenceEntry[] | null;
        error: CmsErrorResponse | null;
    };
}

const GET_CONTENT_ENTRIES = /* GraphQL */ `
    query CmsGetContentEntries($entries: [CmsModelEntryInput!]!) {
        latest: getLatestContentEntries(entries: $entries) {
            ${REFERENCE_ENTRY_FIELDS}
        }
        published: getPublishedContentEntries(entries: $entries) {
            ${REFERENCE_ENTRY_FIELDS}
        }
    }
`;

class GetContentEntriesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: CmsGraphQLClient.Interface) {}

    async execute(params: IGetContentEntriesGatewayParams): GatewayAbstraction.Return {
        let response: GetContentEntriesResponse;
        try {
            response = await this.client.execute<GetContentEntriesResponse>({
                query: GET_CONTENT_ENTRIES,
                variables: {
                    entries: params.entries.map(e => ({ id: e.id, modelId: e.modelId }))
                }
            });
        } catch (error) {
            throw GatewayError.from(error);
        }

        // Two operations in one request: the first error envelope fails the whole call.
        const error = response.latest.error || response.published.error;
        if (error) {
            throw new GatewayError({
                code: error.code,
                message: error.message || "Could not fetch content entries.",
                data: error.data
            });
        }

        return {
            latest: response.latest.data || [],
            published: response.published.data || []
        };
    }
}

export const GetContentEntriesGateway = GatewayAbstraction.createImplementation({
    implementation: GetContentEntriesGatewayImpl,
    dependencies: [CmsGraphQLClient]
});
