import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { DeleteTeamGateway as GatewayAbstraction } from "./abstractions.js";

const DELETE_TEAM = /* GraphQL */ `
    mutation deleteTeam($id: ID!) {
        security {
            deleteTeam(id: $id) {
                data
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

interface DeleteTeamResponse {
    security: {
        deleteTeam: GraphQLResponseEnvelope<boolean | null>;
    };
}

class DeleteTeamGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeleteTeamResponse>({
                query: DELETE_TEAM,
                variables: { id }
            });
            return response.security.deleteTeam;
        });
    }
}

export const DeleteTeamGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteTeamGatewayImpl,
    dependencies: [MainGraphQLClient]
});
