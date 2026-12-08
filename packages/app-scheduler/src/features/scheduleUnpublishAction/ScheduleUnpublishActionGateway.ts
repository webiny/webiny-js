import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { validateGatewayResponse } from "~/features/validateGatewayResponse.js";
import { schedulerEntrySchema } from "~/domain/schedulerEntry.js";
import { SCHEDULER_ENTRY_FIELDS } from "~/features/graphqlFields.js";
import { ERROR_FIELDS } from "~/features/graphqlFields.js";
import { ScheduleUnpublishActionGateway as GatewayAbstraction } from "./abstractions.js";
import { type IScheduleUnpublishActionGatewayExecuteParams } from "./abstractions.js";
import { type IScheduleUnpublishActionGatewayExecuteResponse } from "./abstractions.js";
import { type SchedulerEntry } from "~/types.js";
import { type SchedulerErrorResponse } from "~/types.js";
import { ScheduleActionType } from "~/types.js";

const SCHEDULE_UNPUBLISH_ACTION_MUTATION = /* GraphQL */ `
    mutation ScheduleUnpublishAction(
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

interface ScheduleUnpublishActionResponse {
    scheduler: {
        scheduleAction: {
            data: SchedulerEntry | null;
            error: SchedulerErrorResponse | null;
        };
    };
}

class ScheduleUnpublishActionGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(
        params: IScheduleUnpublishActionGatewayExecuteParams
    ): Promise<IScheduleUnpublishActionGatewayExecuteResponse> {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ScheduleUnpublishActionResponse>({
                query: SCHEDULE_UNPUBLISH_ACTION_MUTATION,
                variables: {
                    namespace: params.namespace,
                    targetId: params.targetId,
                    scheduleFor: params.scheduleOn,
                    actionType: ScheduleActionType.unpublish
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

export const ScheduleUnpublishActionGateway = GatewayAbstraction.createImplementation({
    implementation: ScheduleUnpublishActionGatewayImpl,
    dependencies: [MainGraphQLClient]
});
