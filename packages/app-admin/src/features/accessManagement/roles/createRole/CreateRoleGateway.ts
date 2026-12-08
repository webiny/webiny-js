import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { Role } from "../../types.js";
import { CreateRoleGateway as GatewayAbstraction } from "./abstractions.js";
import { type ICreateRoleData } from "./abstractions.js";

const CREATE_ROLE = /* GraphQL */ `
    mutation createRole($data: SecurityRoleCreateInput!) {
        security {
            role: createRole(data: $data) {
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

interface CreateRoleResponse {
    security: {
        role: GraphQLResponseEnvelope<Role | null>;
    };
}

class CreateRoleGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(data: ICreateRoleData): GatewayAbstraction.Return {
        const { data: role } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CreateRoleResponse>({
                query: CREATE_ROLE,
                variables: { data }
            });
            return response.security.role;
        });

        if (!role) {
            throw new GatewayError({ message: "Failed to create role." });
        }

        return role;
    }
}

export const CreateRoleGateway = GatewayAbstraction.createImplementation({
    implementation: CreateRoleGatewayImpl,
    dependencies: [MainGraphQLClient]
});
