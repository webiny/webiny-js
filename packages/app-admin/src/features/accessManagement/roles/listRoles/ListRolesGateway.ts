import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { Role } from "../../types.js";
import { ListRolesGateway as GatewayAbstraction } from "./abstractions.js";

const ROLE_FIELDS = `
    id
    name
    slug
    description
    permissions
    system
    plugin
    createdOn
`;

const LIST_ROLES = /* GraphQL */ `
    query listRoles {
        security {
            roles: listRoles {
                data {
                    ${ROLE_FIELDS}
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

interface ListRolesResponse {
    security: {
        roles: GraphQLResponseEnvelope<Role[] | null>;
    };
}

class ListRolesGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListRolesResponse>({
                query: LIST_ROLES
            });
            return response.security.roles;
        });

        return { data: data ?? [] };
    }
}

export const ListRolesGateway = GatewayAbstraction.createImplementation({
    implementation: ListRolesGatewayImpl,
    dependencies: [MainGraphQLClient]
});
