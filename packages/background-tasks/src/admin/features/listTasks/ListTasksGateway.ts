import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/index.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import {
    ListTasksGateway as GatewayAbstraction,
    type IListTasksInput,
    type IListTasksMeta
} from "./abstractions.js";
import type { Task } from "~/admin/shared/types.js";

const LIST_TASKS = /* GraphQL */ `
    query ListTasks(
        $where: WebinyBackgroundTaskListWhereInput
        $sort: [WebinyBackgroundTaskListSorter!]
        $limit: Int
        $after: String
        $search: String
    ) {
        backgroundTasks {
            listTasks(where: $where, sort: $sort, limit: $limit, after: $after, search: $search) {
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

interface ListTasksResponse {
    backgroundTasks: {
        listTasks: {
            data: Task[] | null;
            meta: IListTasksMeta | null;
            error: { code: string; message: string; data: unknown } | null;
        };
    };
}

const EMPTY_META: IListTasksMeta = { cursor: null, hasMoreItems: false, totalCount: 0 };

class ListTasksGraphQLGateway implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(input: IListTasksInput): GatewayAbstraction.Return {
        return unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListTasksResponse>({
                query: LIST_TASKS,
                variables: {
                    where: input.where,
                    sort: input.sort,
                    limit: input.limit,
                    after: input.after,
                    search: input.search
                }
            });
            const { data, meta, error } = response.backgroundTasks.listTasks;
            return {
                data: { items: data || [], meta: meta || EMPTY_META },
                error
            };
        });
    }
}

export const ListTasksGateway = GatewayAbstraction.createImplementation({
    implementation: ListTasksGraphQLGateway,
    dependencies: [MainGraphQLClient]
});
