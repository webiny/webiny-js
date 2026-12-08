import { MainGraphQLClient } from "@webiny/app/exports/admin.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { CompareEntryRevisionsGateway as GatewayAbstraction } from "./abstractions.js";
import type { ICompareEntryRevisionsParams } from "./abstractions.js";
import type { ICompareEntryRevisionsResult } from "./abstractions.js";

interface CompareEntryRevisionsResponse {
    cms: {
        compareEntryRevisions: GraphQLResponseEnvelope<ICompareEntryRevisionsResult | null>;
    };
}

const COMPARE_ENTRY_REVISIONS_QUERY = /* GraphQL */ `
    query CompareEntryRevisions($modelId: String!, $revisionId1: String!, $revisionId2: String!) {
        cms {
            compareEntryRevisions(
                modelId: $modelId
                revisionId1: $revisionId1
                revisionId2: $revisionId2
            ) {
                data {
                    html
                    summary
                }
                error {
                    message
                    code
                    data
                }
            }
        }
    }
`;

class CompareEntryRevisionsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: ICompareEntryRevisionsParams): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CompareEntryRevisionsResponse>({
                query: COMPARE_ENTRY_REVISIONS_QUERY,
                variables: params
            });
            return response.cms.compareEntryRevisions;
        });
        return data;
    }
}

export const CompareEntryRevisionsGateway = GatewayAbstraction.createImplementation({
    implementation: CompareEntryRevisionsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
