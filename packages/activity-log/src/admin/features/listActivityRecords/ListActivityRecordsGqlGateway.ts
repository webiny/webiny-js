import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import type { GraphQLResponseEnvelopeError } from "@webiny/app/features/graphqlClient/index.js";
import type { TimelineRecordDto } from "~/admin/domain/TimelineRecordDto.js";
import { ListActivityRecordsGateway as GatewayAbstraction } from "./abstractions.js";

interface ListRecordsMeta {
    cursor: string | null;
    hasMoreItems: boolean;
}

interface ListRecordsResponse {
    activityLog: {
        listRecords: {
            data: TimelineRecordDto[] | null;
            meta: ListRecordsMeta | null;
            error: GraphQLResponseEnvelopeError | null;
        };
    };
}

interface ListRecordsVariables {
    targetType: string;
    targetId: string;
    modelId: string;
    revision: string | null;
    actorId: string | null;
    limit: number | null;
    after: string | null;
}

/*
 * Every field is named, and none of them is a value: a record says which fields changed, never
 * what they became.
 */
const LIST_RECORDS = /* GraphQL */ `
    query ActivityLogListRecords(
        $targetType: String!
        $targetId: ID!
        $modelId: ID!
        $revision: String
        $actorId: String
        $limit: Int
        $after: String
    ) {
        activityLog {
            listRecords(
                targetType: $targetType
                targetId: $targetId
                modelId: $modelId
                revision: $revision
                actorId: $actorId
                limit: $limit
                after: $after
            ) {
                data {
                    id
                    targetType
                    targetId
                    revision
                    timestamp
                    actor {
                        id
                        type
                        displayName
                    }
                    action
                    source
                    correlationId
                    changeset {
                        path
                        label
                        operation
                    }
                    truncated
                    subject {
                        id
                        label
                    }
                    hasNote
                    summary
                    summaryKind
                    summaryRunId
                    summaryPending
                }
                meta {
                    cursor
                    hasMoreItems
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

class ListActivityRecordsGqlGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: GatewayAbstraction.Params): GatewayAbstraction.Return {
        const variables: ListRecordsVariables = {
            targetType: params.targetType,
            targetId: params.targetId,
            modelId: params.modelId,
            revision: params.revision ?? null,
            actorId: params.actorId ?? null,
            limit: params.limit ?? null,
            after: params.after ?? null
        };

        const { data, meta } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListRecordsResponse, ListRecordsVariables>({
                query: LIST_RECORDS,
                variables
            });

            return response.activityLog.listRecords;
        });

        return {
            records: data ?? [],
            cursor: meta?.cursor ?? null,
            hasMore: meta?.hasMoreItems === true
        };
    }
}

export const ListActivityRecordsGqlGateway = GatewayAbstraction.createImplementation({
    implementation: ListActivityRecordsGqlGatewayImpl,
    dependencies: [MainGraphQLClient]
});
