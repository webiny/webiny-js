import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import type { Team } from "../../types.js";
import { CreateTeamGateway as GatewayAbstraction } from "./abstractions.js";
import { type ICreateTeamData } from "./abstractions.js";

const CREATE_TEAM = /* GraphQL */ `
    mutation createTeam($data: SecurityTeamCreateInput!) {
        security {
            team: createTeam(data: $data) {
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

interface CreateTeamResponse {
    security: {
        team: GraphQLResponseEnvelope<Team | null>;
    };
}

class CreateTeamGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(data: ICreateTeamData): GatewayAbstraction.Return {
        const { data: team } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CreateTeamResponse>({
                query: CREATE_TEAM,
                variables: { data }
            });
            return response.security.team;
        });

        if (!team) {
            throw new GatewayError({ message: "Failed to create team." });
        }

        return team;
    }
}

export const CreateTeamGateway = GatewayAbstraction.createImplementation({
    implementation: CreateTeamGatewayImpl,
    dependencies: [MainGraphQLClient]
});
