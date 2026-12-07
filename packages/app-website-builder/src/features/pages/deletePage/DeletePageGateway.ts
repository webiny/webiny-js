import { DeletePageGateway as GatewayAbstraction } from "./abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

const DELETE_PAGE = /* GraphQL */ `
    mutation DeletePage($id: ID!, $permanently: Boolean) {
        websiteBuilder {
            deletePage(id: $id, permanently: $permanently) {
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

type DeletePageResponse = {
    websiteBuilder: {
        deletePage: {
            data: boolean | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class DeletePageGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string, permanently: boolean): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeletePageResponse>({
                query: DELETE_PAGE,
                variables: { id, permanently }
            });

            return response.websiteBuilder.deletePage;
        });
    }
}

export const DeletePageGateway = GatewayAbstraction.createImplementation({
    implementation: DeletePageGatewayImpl,
    dependencies: [MainGraphQLClient]
});
