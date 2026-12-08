import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelope } from "@webiny/app/features/graphqlClient/index.js";
import { AbortTaskGateway as GatewayAbstraction } from "./abstractions.js";
import { type IAbortTaskInput } from "./abstractions.js";
import type { Task } from "~/admin/shared/types.js";

const ABORT_TASK = /* GraphQL */ `
    mutation AbortTask($id: ID!, $message: String) {
        backgroundTasks {
            abortTask(id: $id, message: $message) {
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

type AbortTaskResponse = {
    backgroundTasks: {
        abortTask: GraphQLResponseEnvelope<Task>;
    };
};

class AbortTaskGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(input: IAbortTaskInput): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<AbortTaskResponse>({
                query: ABORT_TASK,
                variables: { id: input.id, message: input.message }
            });
            return response.backgroundTasks.abortTask;
        });
        return data;
    }
}

export const AbortTaskGateway = GatewayAbstraction.createImplementation({
    implementation: AbortTaskGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
