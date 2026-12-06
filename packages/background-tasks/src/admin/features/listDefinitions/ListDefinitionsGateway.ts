import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { ListDefinitionsGateway as GatewayAbstraction } from "./abstractions.js";
import type { TaskDefinition } from "~/admin/shared/types.js";

const LIST_DEFINITIONS = /* GraphQL */ `
    query ListTaskDefinitions {
        backgroundTasks {
            listDefinitions {
                data {
                    id
                    title
                    description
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

type ListDefinitionsResponse = {
    backgroundTasks: {
        listDefinitions: GraphQLResponseEnvelope<TaskDefinition[]>;
    };
};

class ListDefinitionsGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListDefinitionsResponse>({
                query: LIST_DEFINITIONS
            });
            return response.backgroundTasks.listDefinitions;
        });
        return data;
    }
}

export const ListDefinitionsGateway = GatewayAbstraction.createImplementation({
    implementation: ListDefinitionsGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
