import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { Role } from "../../types.js";
import { UpdateRoleGateway as GatewayAbstraction } from "./abstractions.js";
import { type IUpdateRoleData } from "./abstractions.js";

const UPDATE_ROLE = /* GraphQL */ `
    mutation updateRole($id: ID!, $data: SecurityRoleUpdateInput!) {
        security {
            role: updateRole(id: $id, data: $data) {
                data {
                    id
                    name
                    slug
                    description
                    permissions
                    system
                    plugin
                    createdOn
                }
                error {
                    code
                    message
                    data
                }
            }
        }
    }
`;

interface UpdateRoleResponse {
    security: {
        role: GraphQLResponseEnvelope<Role | null>;
    };
}

class UpdateRoleGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string, data: IUpdateRoleData): GatewayAbstraction.Return {
        const { data: role } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateRoleResponse>({
                query: UPDATE_ROLE,
                variables: { id, data }
            });
            return response.security.role;
        });

        if (!role) {
            throw new GatewayError({ message: "Failed to update role." });
        }

        return role;
    }
}

export const UpdateRoleGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateRoleGatewayImpl,
    dependencies: [MainGraphQLClient]
});
