import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { Team } from "../../types.js";
import { UpdateTeamGateway as GatewayAbstraction } from "./abstractions.js";
import { type IUpdateTeamData } from "./abstractions.js";

const UPDATE_TEAM = /* GraphQL */ `
    mutation updateTeam($id: ID!, $data: SecurityTeamUpdateInput!) {
        security {
            team: updateTeam(id: $id, data: $data) {
                data {
                    id
                    name
                    slug
                    description
                    roles {
                        id
                        slug
                        name
                    }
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

interface UpdateTeamResponse {
    security: {
        team: GraphQLResponseEnvelope<Team | null>;
    };
}

class UpdateTeamGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string, data: IUpdateTeamData): GatewayAbstraction.Return {
        const { data: team } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<UpdateTeamResponse>({
                query: UPDATE_TEAM,
                variables: { id, data }
            });
            return response.security.team;
        });

        if (!team) {
            throw new GatewayError({ message: "Failed to update team." });
        }

        return team;
    }
}

export const UpdateTeamGateway = GatewayAbstraction.createImplementation({
    implementation: UpdateTeamGatewayImpl,
    dependencies: [MainGraphQLClient]
});
