import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { GetTaskGateway as GatewayAbstraction } from "./abstractions.js";
import type { Task } from "~/admin/shared/types.js";

const GET_TASK = /* GraphQL */ `
    query GetTask($id: ID!) {
        backgroundTasks {
            getTask(id: $id) {
                data {
                    id
                    createdOn
                    savedOn
                    createdBy {
                        id
                        displayName
                        type
                    }
                    name
                    definitionId
                    parentId
                    executionName
                    iterations
                    input
                    output
                    taskStatus
                    startedOn
                    finishedOn
                    eventResponse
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

type GetTaskResponse = {
    backgroundTasks: {
        getTask: GraphQLResponseEnvelope<Task | null>;
    };
};

class GetTaskGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(id: string): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetTaskResponse>({
                query: GET_TASK,
                variables: { id }
            });
            return response.backgroundTasks.getTask;
        });
        return data;
    }
}

export const GetTaskGateway = GatewayAbstraction.createImplementation({
    implementation: GetTaskGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
