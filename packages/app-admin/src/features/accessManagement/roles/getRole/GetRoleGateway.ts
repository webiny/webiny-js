import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { Role } from "../../types.js";
import { GetRoleGateway as GatewayAbstraction } from "./abstractions.js";

const GET_ROLE = /* GraphQL */ `
    query getRole($id: ID!) {
        security {
            role: getRole(where: { id: $id }) {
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

interface GetRoleResponse {
    security: {
        role: GraphQLResponseEnvelope<Role | null>;
    };
}

class GetRoleGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetRoleResponse>({
                query: GET_ROLE,
                variables: { id }
            });
            return response.security.role;
        });
        return data;
    }
}

export const GetRoleGateway = GatewayAbstraction.createImplementation({
    implementation: GetRoleGatewayImpl,
    dependencies: [MainGraphQLClient]
});
