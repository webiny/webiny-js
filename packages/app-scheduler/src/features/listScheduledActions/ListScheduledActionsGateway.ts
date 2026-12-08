import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import zod from "zod";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { validateGatewayResponse } from "~/features/validateGatewayResponse.js";
import { schedulerEntrySchema } from "~/domain/schedulerEntry.js";
import { SCHEDULER_ENTRY_FIELDS } from "~/features/graphqlFields.js";
import { ERROR_FIELDS } from "~/features/graphqlFields.js";
import { ListScheduledActionsGateway as GatewayAbstraction } from "./abstractions.js";
import { type IListScheduledActionsGatewayExecuteParams } from "./abstractions.js";
import { type IListScheduledActionsGatewayExecuteResponse } from "./abstractions.js";
import type { SchedulerEntry } from "~/types.js";
import type { SchedulerErrorResponse } from "~/types.js";
import type { SchedulerMetaResponse } from "~/types.js";

const LIST_SCHEDULED_ACTIONS_QUERY = /* GraphQL */ `
    query ListScheduledActions(
        $namespace: String!
        $where: ListScheduledActionsWhereInput
        $sort: [ListScheduledActionsSorter!]
        $limit: Int
        $after: String
    ) {
        scheduler {
            listScheduledActions(
                namespace: $namespace
                where: $where
                sort: $sort
                limit: $limit
                after: $after
            ) {
                data {
                    ${SCHEDULER_ENTRY_FIELDS}
                }
                meta {
                    totalCount
                    cursor
                    hasMoreItems
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;

interface ListScheduledActionsResponse {
    scheduler: {
        listScheduledActions: {
            data: SchedulerEntry[] | null;
            meta: SchedulerMetaResponse | null;
            error: SchedulerErrorResponse | null;
        };
    };
}

const schema = zod.object({
    data: zod.array(schedulerEntrySchema),
    meta: zod.object({
        totalCount: zod.number(),
        cursor: zod.string().nullable(),
        hasMoreItems: zod.boolean()
    })
});

class ListScheduledActionsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(
        params: IListScheduledActionsGatewayExecuteParams
    ): Promise<IListScheduledActionsGatewayExecuteResponse> {
        const { data, meta } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListScheduledActionsResponse>({
                query: LIST_SCHEDULED_ACTIONS_QUERY,
                variables: {
                    namespace: params.namespace,
                    where: params.where,
                    limit: params.limit,
                    after: params.after,
                    sort: params.sort
                }
            });
            return response.scheduler.listScheduledActions;
        });

        const validated = await validateGatewayResponse(schema, { data, meta });

        return {
            items: validated.data,
            meta: validated.meta
        };
    }
}

export const ListScheduledActionsGateway = GatewayAbstraction.createImplementation({
    implementation: ListScheduledActionsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
