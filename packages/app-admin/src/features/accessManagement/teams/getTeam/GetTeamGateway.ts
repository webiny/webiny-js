import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { Team } from "../../types.js";
import { GetTeamGateway as GatewayAbstraction } from "./abstractions.js";

const GET_TEAM = /* GraphQL */ `
    query getTeam($id: ID!) {
        security {
            team: getTeam(where: { id: $id }) {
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

interface GetTeamResponse {
    security: {
        team: GraphQLResponseEnvelope<Team | null>;
    };
}

class GetTeamGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetTeamResponse>({
                query: GET_TEAM,
                variables: { id }
            });
            return response.security.team;
        });
        return data;
    }
}

export const GetTeamGateway = GatewayAbstraction.createImplementation({
    implementation: GetTeamGatewayImpl,
    dependencies: [MainGraphQLClient]
});
