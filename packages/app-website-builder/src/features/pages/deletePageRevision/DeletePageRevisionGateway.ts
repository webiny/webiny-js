import { DeletePageRevisionGateway as GatewayAbstraction } from "./abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

const DELETE_PAGE_REVISION = /* GraphQL */ `
    mutation DeletePageRevision($id: ID!) {
        websiteBuilder {
            deletePageRevision(id: $id) {
                data
                error {
                    code
                    data
                    message
                }
            }
        }
    }
`;

type DeletePageRevisionResponse = {
    websiteBuilder: {
        deletePageRevision: {
            data: boolean | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class DeletePageRevisionGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeletePageRevisionResponse>({
                query: DELETE_PAGE_REVISION,
                variables: { id }
            });

            return response.websiteBuilder.deletePageRevision;
        });
    }
}

export const DeletePageRevisionGateway = GatewayAbstraction.createImplementation({
    implementation: DeletePageRevisionGatewayImpl,
    dependencies: [MainGraphQLClient]
});
