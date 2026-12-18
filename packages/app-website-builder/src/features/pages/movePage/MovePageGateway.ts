import { MovePageGateway as GatewayAbstraction } from "./abstractions.js";
import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";

const MOVE_PAGE = /* GraphQL */ `
    mutation MovePage($id: ID!, $folderId: ID!) {
        websiteBuilder {
            movePage(id: $id, folderId: $folderId) {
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

type MovePageResponse = {
    websiteBuilder: {
        movePage: {
            data: boolean | null;
            error: { code: string; message: string; data: any } | null;
        };
    };
};

class MovePageGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string, folderId: string): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<MovePageResponse>({
                query: MOVE_PAGE,
                variables: { id, folderId }
            });

            return response.websiteBuilder.movePage;
        });
    }
}

export const MovePageGateway = GatewayAbstraction.createImplementation({
    implementation: MovePageGatewayImpl,
    dependencies: [MainGraphQLClient]
});
