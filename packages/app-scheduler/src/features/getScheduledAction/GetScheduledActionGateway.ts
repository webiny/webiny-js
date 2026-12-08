import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { schedulerEntrySchema } from "~/domain/schedulerEntry.js";
import { SCHEDULER_ENTRY_FIELDS } from "~/features/graphqlFields.js";
import { ERROR_FIELDS } from "~/features/graphqlFields.js";
import { validateGatewayResponse } from "~/features/validateGatewayResponse.js";
import { GetScheduledActionGateway as GatewayAbstraction } from "./abstractions.js";
import { type IGetScheduledActionGatewayExecuteParams } from "./abstractions.js";
import type { SchedulerEntry } from "~/types.js";
import type { SchedulerErrorResponse } from "~/types.js";

const GET_SCHEDULED_ACTION_QUERY = /* GraphQL */ `
    query GetTargetScheduledActionQuery($namespace: String!, $id: ID!) {
        scheduler {
            getTargetScheduledAction(namespace: $namespace, id: $id) {
                data {
                    ${SCHEDULER_ENTRY_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;

interface GetScheduledActionResponse {
    scheduler: {
        getTargetScheduledAction: {
            data: SchedulerEntry | null;
            error: SchedulerErrorResponse | null;
        };
    };
}

class GetScheduledActionGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: IGetScheduledActionGatewayExecuteParams): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<GetScheduledActionResponse>({
                query: GET_SCHEDULED_ACTION_QUERY,
                variables: {
                    namespace: params.namespace,
                    id: params.id
                }
            });
            return response.scheduler.getTargetScheduledAction;
        });

        if (!data) {
            return null;
        }

        return validateGatewayResponse(schedulerEntrySchema, data);
    }
}

export const GetScheduledActionGateway = GatewayAbstraction.createImplementation({
    implementation: GetScheduledActionGatewayImpl,
    dependencies: [MainGraphQLClient]
});
