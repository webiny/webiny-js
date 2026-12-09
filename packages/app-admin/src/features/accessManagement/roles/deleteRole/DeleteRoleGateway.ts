import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { DeleteRoleGateway as GatewayAbstraction } from "./abstractions.js";

const DELETE_ROLE = /* GraphQL */ `
    mutation deleteRole($id: ID!) {
        security {
            deleteRole(id: $id) {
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

interface DeleteRoleResponse {
    security: {
        deleteRole: GraphQLResponseEnvelope<boolean | null>;
    };
}

class DeleteRoleGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeleteRoleResponse>({
                query: DELETE_ROLE,
                variables: { id }
            });
            return response.security.deleteRole;
        });
    }
}

export const DeleteRoleGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteRoleGatewayImpl,
    dependencies: [MainGraphQLClient]
});
