import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { DeleteRedirectGateway as GatewayAbstraction } from "./abstractions.js";
import { type DeleteRedirectParams } from "./abstractions.js";

const DELETE_REDIRECT = /* GraphQL */ `
    mutation DeleteRedirect($id: ID!) {
        websiteBuilder {
            deleteRedirect(id: $id) {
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

interface DeleteRedirectResponse {
    websiteBuilder: {
        deleteRedirect: {
            data: boolean | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
}

class DeleteRedirectGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: DeleteRedirectParams): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeleteRedirectResponse>({
                query: DELETE_REDIRECT,
                variables: { id: params.id }
            });

            return response.websiteBuilder.deleteRedirect;
        });
    }
}

export const DeleteRedirectGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteRedirectGatewayImpl,
    dependencies: [MainGraphQLClient]
});
