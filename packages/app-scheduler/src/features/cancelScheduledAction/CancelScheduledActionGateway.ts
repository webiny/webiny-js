import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ERROR_FIELDS } from "~/features/graphqlFields.js";
import { CancelScheduledActionGateway as GatewayAbstraction } from "./abstractions.js";
import { type ICancelScheduledActionGatewayParams } from "./abstractions.js";
import type { SchedulerErrorResponse } from "~/types.js";

const CANCEL_SCHEDULED_ACTION_MUTATION = /* GraphQL */ `
    mutation ScheduleCancelAction($namespace: String!, $id: ID!) {
        scheduler {
            cancelScheduledAction(namespace: $namespace, id: $id) {
                data
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;

interface CancelScheduledActionResponse {
    scheduler: {
        cancelScheduledAction: {
            data: boolean | null;
            error: SchedulerErrorResponse | null;
        };
    };
}

class CancelScheduledActionGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: ICancelScheduledActionGatewayParams): GatewayAbstraction.Return {
        const { data: cancelled } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CancelScheduledActionResponse>({
                query: CANCEL_SCHEDULED_ACTION_MUTATION,
                variables: {
                    namespace: params.namespace,
                    id: params.id
                }
            });
            return response.scheduler.cancelScheduledAction;
        });

        if (!cancelled) {
            throw new GatewayError({ message: "Could not cancel scheduled action." });
        }
    }
}

export const CancelScheduledActionGateway = GatewayAbstraction.createImplementation({
    implementation: CancelScheduledActionGatewayImpl,
    dependencies: [MainGraphQLClient]
});
