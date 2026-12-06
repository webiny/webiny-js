import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { DeleteTaskGateway as GatewayAbstraction } from "./abstractions.js";

const DELETE_TASK = /* GraphQL */ `
    mutation DeleteTask($id: ID!) {
        backgroundTasks {
            deleteTask(id: $id) {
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

type DeleteTaskResponse = {
    backgroundTasks: {
        deleteTask: GraphQLResponseEnvelope<boolean>;
    };
};

class DeleteTaskGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<DeleteTaskResponse>({
                query: DELETE_TASK,
                variables: { id }
            });
            return response.backgroundTasks.deleteTask;
        });
        return data;
    }
}

export const DeleteTaskGateway = GatewayAbstraction.createImplementation({
    implementation: DeleteTaskGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
