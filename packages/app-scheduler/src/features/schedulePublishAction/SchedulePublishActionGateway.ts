import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { validateGatewayResponse } from "~/features/validateGatewayResponse.js";
import { schedulerEntrySchema } from "~/domain/schedulerEntry.js";
import { SCHEDULER_ENTRY_FIELDS } from "~/features/graphqlFields.js";
import { ERROR_FIELDS } from "~/features/graphqlFields.js";
import { SchedulePublishActionGateway as GatewayAbstraction } from "./abstractions.js";
import { type ISchedulePublishActionGatewayExecuteParams } from "./abstractions.js";
import { type ISchedulePublishActionGatewayExecuteResponse } from "./abstractions.js";
import { type SchedulerEntry } from "~/types.js";
import { type SchedulerErrorResponse } from "~/types.js";
import { ScheduleActionType } from "~/types.js";

const SCHEDULE_PUBLISH_ACTION_MUTATION = /* GraphQL */ `
    mutation CreateSchedulePublishAction(
        $namespace: String!
        $targetId: ID!
        $scheduleFor: DateTime
        $actionType: ScheduleRecordType!
    ) {
        scheduler {
            scheduleAction(
                namespace: $namespace
                targetId: $targetId
                scheduleFor: $scheduleFor
                actionType: $actionType
            ) {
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

interface SchedulePublishActionResponse {
    scheduler: {
        scheduleAction: {
            data: SchedulerEntry | null;
            error: SchedulerErrorResponse | null;
        };
    };
}

class SchedulePublishActionGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(
        params: ISchedulePublishActionGatewayExecuteParams
    ): Promise<ISchedulePublishActionGatewayExecuteResponse> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<SchedulePublishActionResponse>({
                query: SCHEDULE_PUBLISH_ACTION_MUTATION,
                variables: {
                    namespace: params.namespace,
                    targetId: params.targetId,
                    scheduleFor: params.scheduleOn,
                    actionType: ScheduleActionType.publish
                }
            });
            return response.scheduler.scheduleAction;
        });

        if (!data) {
            throw new GatewayError({ message: "The API returned no scheduled action." });
        }

        const item = await validateGatewayResponse(schedulerEntrySchema, data);

        return { item };
    }
}

export const SchedulePublishActionGateway = GatewayAbstraction.createImplementation({
    implementation: SchedulePublishActionGatewayImpl,
    dependencies: [MainGraphQLClient]
});
