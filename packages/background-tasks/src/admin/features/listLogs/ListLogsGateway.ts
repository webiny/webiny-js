import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import {
    ListLogsGateway as GatewayAbstraction,
    type IListLogsInput,
    type IListLogsMeta
} from "./abstractions.js";
import type { TaskLog } from "~/admin/shared/types.js";

const LIST_LOGS = /* GraphQL */ `
    query ListBackgroundTaskLogs(
        $where: WebinyBackgroundTaskLogListWhereInput
        $sort: [WebinyBackgroundTaskLogListSorter!]
        $limit: Int
        $after: String
    ) {
        backgroundTasks {
            listLogs(where: $where, sort: $sort, limit: $limit, after: $after) {
                data {
                    id
                    createdOn
                    executionName
                    iteration
                    items {
                        message
                        createdOn
                        type
                        data
                        error
                    }
                }
                meta {
                    cursor
                    hasMoreItems
                    totalCount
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

interface ListLogsResponse {
    backgroundTasks: {
        listLogs: {
            data: TaskLog[] | null;
            meta: IListLogsMeta | null;
            error: { code: string; message: string; data: unknown } | null;
        };
    };
}

const EMPTY_META: IListLogsMeta = { cursor: null, hasMoreItems: false, totalCount: 0 };

class ListLogsGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(input: IListLogsInput): GatewayAbstraction.Return {
        return unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListLogsResponse>({
                query: LIST_LOGS,
                variables: {
                    where: input.where,
                    sort: input.sort,
                    limit: input.limit,
                    after: input.after
                }
            });
            const { data, meta, error } = response.backgroundTasks.listLogs;
            return {
                data: {
                    items: (data || []).map(log => ({
                        ...log,
                        items: log.items || []
                    })),
                    meta: meta || EMPTY_META
                },
                error
            };
        });
    }
}

export const ListLogsGateway = GatewayAbstraction.createImplementation({
    implementation: ListLogsGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
