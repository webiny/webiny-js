import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import type { Team } from "../../types.js";
import { ListTeamsGateway as GatewayAbstraction } from "./abstractions.js";

const TEAM_FIELDS = `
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
`;

const LIST_TEAMS = /* GraphQL */ `
    query listTeams {
        security {
            teams: listTeams {
                data {
                    ${TEAM_FIELDS}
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

interface ListTeamsResponse {
    security: {
        teams: GraphQLResponseEnvelope<Team[] | null>;
    };
}

class ListTeamsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListTeamsResponse>({
                query: LIST_TEAMS
            });
            return response.security.teams;
        });

        return { data: data ?? [] };
    }
}

export const ListTeamsGateway = GatewayAbstraction.createImplementation({
    implementation: ListTeamsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
