import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { MoveRedirectGateway as GatewayAbstraction } from "./abstractions.js";
import { type MoveRedirectParams } from "./abstractions.js";

const MOVE_REDIRECT = /* GraphQL */ `
    mutation MoveRedirect($id: ID!, $folderId: ID!) {
        websiteBuilder {
            moveRedirect(id: $id, folderId: $folderId) {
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

interface MoveRedirectResponse {
    websiteBuilder: {
        moveRedirect: {
            data: boolean | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
}

class MoveRedirectGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: MoveRedirectParams): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<MoveRedirectResponse>({
                query: MOVE_REDIRECT,
                variables: { id: params.id, folderId: params.folderId }
            });

            return response.websiteBuilder.moveRedirect;
        });
    }
}

export const MoveRedirectGateway = GatewayAbstraction.createImplementation({
    implementation: MoveRedirectGatewayImpl,
    dependencies: [MainGraphQLClient]
});
