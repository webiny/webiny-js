import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { LOCK_RECORD_FIELDS } from "~/features/graphqlFields.js";
import { ERROR_FIELDS } from "~/features/graphqlFields.js";
import { ListLockRecordsGateway as GatewayAbstraction } from "./abstractions.js";
import { type IListLockRecordsParams } from "./abstractions.js";
import type { IRecordLockingError } from "~/types.js";
import type { IRecordLockingLockRecord } from "~/types.js";

interface ListLockRecordsResponse {
    recordLocking: {
        listLockRecords: {
            data: IRecordLockingLockRecord[] | null;
            error: IRecordLockingError | null;
        };
    };
}

const LIST_LOCK_RECORDS_QUERY = /* GraphQL */ `
    query RecordLockingListLockedRecords(
        $where: RecordLockingListWhereInput
        $sort: [RecordLockingListSorter!]
        $limit: Int
        $after: String
    ) {
        recordLocking {
            listLockRecords(where: $where, sort: $sort, limit: $limit, after: $after) {
                data {
                    ${LOCK_RECORD_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;

class ListLockRecordsGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: IListLockRecordsParams): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ListLockRecordsResponse>({
                query: LIST_LOCK_RECORDS_QUERY,
                variables: {
                    where: params.where,
                    limit: params.limit ?? 100
                }
            });

            return response.recordLocking.listLockRecords;
        });

        return data || [];
    }
}

export const ListLockRecordsGateway = GatewayAbstraction.createImplementation({
    implementation: ListLockRecordsGatewayImpl,
    dependencies: [MainGraphQLClient]
});
