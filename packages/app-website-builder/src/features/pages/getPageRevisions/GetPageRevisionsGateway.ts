import { GetPageRevisionsGateway as GatewayAbstraction } from "./abstractions.js";
import type { PageRevisionGatewayDto } from "./PageRevisionGatewayDto.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";

const GET_PAGE_REVISIONS = /* GraphQL */ `
    query GetPageRevisions($entryId: ID!) {
        websiteBuilder {
            getPageRevisions(entryId: $entryId) {
                data {
                    id
                    entryId
                    title
                    version
                    status
                    locked
                    savedOn
                    createdBy {
                        id
                        displayName
                        type
                    }
                    createdOn
                    revisionDescription
                }
                error {
                    code
                    data
                    message
                }
            }
        }
    }
`;

type GetPageRevisionsResponse = {
    websiteBuilder: {
        getPageRevisions: {
            data: PageRevisionGatewayDto[] | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class GetPageRevisionsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(entryId: string): GatewayAbstraction.Return {
        if (!entryId) {
            throw new GatewayError({ message: "Page `id` is mandatory" });
        }

        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetPageRevisionsResponse>({
                query: GET_PAGE_REVISIONS,
                variables: { entryId }
            });

            return response.websiteBuilder.getPageRevisions;
        });
        return data;
    }
}

export const GetPageRevisionsGateway = GatewayAbstraction.createImplementation({
    implementation: GetPageRevisionsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
